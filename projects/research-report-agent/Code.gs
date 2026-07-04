const CONFIG = {
  MODEL: 'gpt-4o-mini',
  MAX_WORDS: 500,
  REPORTS_FOLDER_NAME: '연구 및 보고서 생성 에이전트 문서',
  SPREADSHEET_NAME: '연구 및 보고서 생성 에이전트 로그',
  REPORTS_SHEET: 'reports',
  CHANGES_SHEET: 'changes',
  SNAPSHOTS_SHEET: 'snapshots',
  EXEC_LOG_SHEET: 'execution_log',
  REPLY_SEARCH_QUERY: 'is:unread subject:"[연구 및 보고서 생성 에이전트" newer_than:14d',
  STATUS_ACTIVE: 'ACTIVE',
  STATUS_DONE: 'DONE',
};
const PROCESSED_REPLY_KEY_PREFIX = 'RESEARCH_PROCESSED_REPLY_';

// Form 제출을 받아 보고서를 만들거나 로드한다.
function onFormSubmit(e) {
  const runId = createRunId();
  try {
    const request = parseFormRequest(e);
    const context = initializeOrLoadReport(request);

    const options = generateImprovementOptions({
      topic: context.topic,
      goal: context.goal,
      currentDraft: context.currentDraft,
      latestChangeSummary: context.latestChangeSummary,
    });

    const threadId = sendCoachEmail({
      email: context.email,
      reportId: context.reportId,
      topic: context.topic,
      goal: context.goal,
      docId: context.docId,
      currentDraft: context.currentDraft,
      iteration: context.iteration,
      latestChangeSummary: context.latestChangeSummary,
      options: options,
      isNewReport: context.isNewReport,
    });

    upsertReportRow({
      reportId: context.reportId,
      topic: context.topic,
      goal: context.goal,
      email: context.email,
      docId: context.docId,
      status: CONFIG.STATUS_ACTIVE,
      lastIteration: context.iteration,
      gmailThreadId: threadId,
    });

    appendChangeLog({
      reportId: context.reportId,
      iteration: context.iteration,
      triggerType: context.isNewReport ? 'new_draft' : 'form_reopen',
      actionType: context.isNewReport ? 'INITIAL_DRAFT' : 'COACHING',
      changeSummary: context.latestChangeSummary,
      beforeWordCount: context.previousWordCount,
      afterWordCount: countWords(context.currentDraft),
      docRevisionHint: getDocLastUpdatedIso(context.docId),
      emailThreadId: threadId,
    });

    setLatestSnapshot(context.reportId, context.currentDraft);
    logExecution(runId, 'INFO', 'Research workflow started: ' + context.reportId);
  } catch (error) {
    logExecution(runId, 'ERROR', 'onFormSubmit failed: ' + error.message);
    Logger.log(error.stack || error.message);
  }
}

// 읽지 않은 답장 메일을 찾아 수정을 적용한다.
function processResearchReplies() {
  const runId = createRunId();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    logExecution(runId, 'WARN', 'Another reply processor run is active. Skipping this run.');
    return;
  }

  try {
    const messages = findUnreadReplyMessages();
    logExecution(runId, 'INFO', 'Unread research replies: ' + messages.length);

    messages.forEach(function(message) {
      try {
        processResearchReplyMessage(message, runId);
      } catch (error) {
        logExecution(runId, 'ERROR', 'Reply processing failed: ' + error.message);
      }
    });
  } finally {
    lock.releaseLock();
  }
}

// 한 건의 답장 메일을 처리하고 보고서를 수정한다.
function processResearchReplyMessage(message, runId) {
  const messageId = message.getId();
  if (isReplyMessageProcessed(messageId)) {
    message.markRead();
    logExecution(runId, 'INFO', 'Already processed reply skipped: ' + messageId);
    return;
  }

  const reportId = extractReportIdFromSubject(message.getSubject());
  if (!reportId) {
    return;
  }

  const report = getReportById(reportId);
  if (!report || report.status === CONFIG.STATUS_DONE) {
    message.markRead();
    return;
  }

  if (isAutoReplyMessage(message)) {
    message.markRead();
    logExecution(runId, 'INFO', 'Auto-reply ignored: ' + report.reportId);
    return;
  }

  const body = extractLatestUserReplyText(message.getPlainBody());
  const action = parseUserActionFromReply(body);
  if (action.type === 'IGNORE') {
    message.markRead();
    logExecution(runId, 'INFO', 'Empty/invalid reply ignored: ' + report.reportId);
    return;
  }

  const currentDraft = readDocumentText(report.docId);
  const revisedDraft = reviseDraftByAction({
    topic: report.topic,
    goal: report.goal,
    currentDraft: currentDraft,
    action: action,
  });

  replaceDocumentBody(report.docId, revisedDraft);

  const changeSummary = summarizeRecentChange(currentDraft, revisedDraft);
  const nextOptions = generateImprovementOptions({
    topic: report.topic,
    goal: report.goal,
    currentDraft: revisedDraft,
    latestChangeSummary: changeSummary,
  });

  const nextIteration = Number(report.lastIteration || 1) + 1;
  const threadId = sendIterationEmail({
    email: report.email,
    reportId: report.reportId,
    topic: report.topic,
    goal: report.goal,
    docId: report.docId,
    currentDraft: revisedDraft,
    iteration: nextIteration,
    appliedAction: action.raw,
    changeSummary: changeSummary,
    options: nextOptions,
  });

  updateReportRow(report.reportId, {
    lastIteration: nextIteration,
    gmailThreadId: threadId || report.gmailThreadId,
    updatedAt: new Date(),
  });

  appendChangeLog({
    reportId: report.reportId,
    iteration: nextIteration,
    triggerType: 'email_reply',
    actionType: action.type,
    changeSummary: changeSummary,
    beforeWordCount: countWords(currentDraft),
    afterWordCount: countWords(revisedDraft),
    docRevisionHint: getDocLastUpdatedIso(report.docId),
    emailThreadId: threadId || report.gmailThreadId,
  });

  setLatestSnapshot(report.reportId, revisedDraft);
  markReplyMessageProcessed(messageId);
  message.markRead();
  logExecution(runId, 'INFO', 'Reply applied: ' + report.reportId + ' / action=' + action.type);
}

// 중복 처리를 막기 위한 답장 메시지 키를 만든다.
function getProcessedReplyKey(messageId) {
  return PROCESSED_REPLY_KEY_PREFIX + messageId;
}

// 답장 메시지가 이미 처리되었는지 확인한다.
function isReplyMessageProcessed(messageId) {
  return PropertiesService.getScriptProperties().getProperty(getProcessedReplyKey(messageId)) === '1';
}

// 답장 메시지를 처리 완료로 표시한다.
function markReplyMessageProcessed(messageId) {
  PropertiesService.getScriptProperties().setProperty(getProcessedReplyKey(messageId), '1');
}

// 수동으로 연구 보고서 워크플로우를 시작한다.
function startResearchReport(title, email) {
  const fakeEvent = {
    response: {
      getItemResponses: function() {
        return [
          createMockItemResponse('Title', title || 'The impact of smartphone use before sleep on learning performance'),
          createMockItemResponse('Email', email || 'you@example.com'),
        ];
      },
    },
  };
  onFormSubmit(fakeEvent);
}

// Form 이벤트 테스트용 Mock 응답 객체를 만든다.
function createMockItemResponse(title, value) {
  return {
    getResponse: function() {
      return value;
    },
    getItem: function() {
      return {
        getTitle: function() {
          return title;
        },
      };
    },
  };
}

// Form 응답에서 title과 email을 추출한다.
function parseFormRequest(e) {
  if (!e || !e.response) {
    throw new Error('Form event payload is required.');
  }

  const itemResponses = e.response.getItemResponses();
  const title = getResponseByKeyword(itemResponses, ['title', 'topic', 'research', 'subject', '제목', '주제'], 0);
  const email = getFormResponseEmail(e, itemResponses);

  if (!title) {
    throw new Error('Title is required.');
  }
  if (!email) {
    throw new Error('Email is required.');
  }

  return {
    topic: String(title).trim(),
    goal: getWordLimitGoal(),
    email: String(email).trim(),
  };
}

// Form 응답에서 이메일을 추출한다. (필드 우선, 없으면 응답자 이메일)
function getFormResponseEmail(e, itemResponses) {
  const fromField = getResponseByKeyword(itemResponses, ['email', 'mail', '메일'], 1);
  if (fromField && String(fromField).trim()) {
    return String(fromField).trim();
  }

  if (e && e.response && typeof e.response.getRespondentEmail === 'function') {
    const respondentEmail = e.response.getRespondentEmail();
    if (respondentEmail && String(respondentEmail).trim()) {
      return String(respondentEmail).trim();
    }
  }

  throw new Error('Email is required. Form에 Email 질문을 추가하거나 이메일 수집을 켜주세요.');
}

function getWordLimitGoal() {
  return CONFIG.MAX_WORDS + ' words or less';
}

// 새 보고서를 만들거나 기존 보고서를 로드한다.
function initializeOrLoadReport(request) {
  const reportId = createReportIdFromTopic(request.topic);
  const existing = getReportById(reportId);

  if (existing) {
    const currentDraft = readDocumentText(existing.docId);
    const previousSnapshot = getLatestSnapshot(existing.reportId);
    const latestChangeSummary = previousSnapshot
      ? summarizeRecentChange(previousSnapshot, currentDraft)
      : 'No prior snapshot exists. Starting from current draft as baseline.';

    return {
      isNewReport: false,
      reportId: existing.reportId,
      topic: existing.topic || request.topic,
      goal: existing.goal || request.goal,
      email: existing.email || request.email,
      docId: existing.docId,
      currentDraft: currentDraft,
      previousWordCount: previousSnapshot ? countWords(previousSnapshot) : countWords(currentDraft),
      latestChangeSummary: latestChangeSummary,
      iteration: Number(existing.lastIteration || 1),
    };
  }

  const initialDraft = generateInitialDraft({
    topic: request.topic,
    goal: request.goal,
  });
  const docId = createResearchDocument(reportId, request.topic, initialDraft);

  return {
    isNewReport: true,
    reportId: reportId,
    topic: request.topic,
    goal: request.goal,
    email: request.email,
    docId: docId,
    currentDraft: initialDraft,
    previousWordCount: 0,
    latestChangeSummary: 'Initial draft created from the submitted topic and goal.',
    iteration: 1,
  };
}

// 키워드 목록과 매치되는 응답을 찾는다.
function getResponseByKeyword(itemResponses, keywords, fallbackIndex) {
  const loweredKeywords = keywords.map(function(k) {
    return k.toLowerCase();
  });

  for (let i = 0; i < itemResponses.length; i++) {
    const title = String(itemResponses[i].getItem().getTitle() || '').toLowerCase();
    const matched = loweredKeywords.some(function(keyword) {
      return title.indexOf(keyword) !== -1;
    });
    if (matched) {
      return itemResponses[i].getResponse();
    }
  }

  if (typeof fallbackIndex === 'number' && itemResponses[fallbackIndex]) {
    return itemResponses[fallbackIndex].getResponse();
  }
  return '';
}

// 이메일 제목에서 보고서 ID를 추출한다.
function extractReportIdFromSubject(subject) {
  const match = String(subject || '').match(/\[연구 및 보고서 생성 에이전트 ([^\]]+)\]/i);
  return match ? match[1].trim() : null;
}

// 이메일 본문에서 사용자 액션(A/B/C/NEW)을 파싱한다.
function parseUserActionFromReply(body) {
  const text = String(body || '').trim();
  if (!text) {
    return { type: 'IGNORE', raw: '', instruction: '' };
  }

  const upper = text.toUpperCase();

  if (upper.indexOf('NEW:') !== -1) {
    const instruction = text.split(/NEW:/i)[1].trim();
    if (!instruction) {
      return { type: 'IGNORE', raw: '', instruction: '' };
    }
    return {
      type: 'NEW',
      raw: 'NEW: ' + instruction,
      instruction: instruction,
    };
  }

  if (/\bA\b/.test(upper)) {
    return { type: 'A', raw: 'A', instruction: '' };
  }
  if (/\bB\b/.test(upper)) {
    return { type: 'B', raw: 'B', instruction: '' };
  }
  if (/\bC\b/.test(upper)) {
    return { type: 'C', raw: 'C', instruction: '' };
  }

  return {
    type: 'NEW',
    raw: 'NEW: ' + text.substring(0, 200),
    instruction: text,
  };
}

// 답장 본문에서 사용자가 방금 입력한 영역만 추출한다.
function extractLatestUserReplyText(body) {
  const lines = String(body || '').split('\n');
  const kept = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] || '';
    const line = raw.trim();
    const lower = line.toLowerCase();

    if (
      lower.indexOf('on ') === 0 && lower.indexOf(' wrote:') !== -1 ||
      lower.indexOf('from:') === 0 ||
      lower.indexOf('subject:') === 0 ||
      line.indexOf('>') === 0 ||
      lower.indexOf('-----original message-----') !== -1
    ) {
      break;
    }

    kept.push(raw);
  }

  return kept.join('\n').trim();
}

// 자동응답/시스템 메일을 걸러낸다.
function isAutoReplyMessage(message) {
  const from = String(message.getFrom() || '').toLowerCase();
  const subject = String(message.getSubject() || '').toLowerCase();
  const autoHints = ['mailer-daemon', 'postmaster', 'no-reply', 'noreply', 'auto-reply', 'automatic reply'];

  return autoHints.some(function(token) {
    return from.indexOf(token) !== -1 || subject.indexOf(token) !== -1;
  });
}

// OpenAI API를 호출하여 메시지를 처리한다.
function callOpenAI(messages, temperature, maxTokens) {
  const apiKey = getScriptProperty('OPENAI_API_KEY');
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set in Script Properties.');
  
  const payload = {
    model: CONFIG.MODEL,
    messages: messages,
    temperature: typeof temperature === 'number' ? temperature : 0.4,
    max_tokens: typeof maxTokens === 'number' ? maxTokens : 1800,
  };

  const res = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + apiKey },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  const code = res.getResponseCode();
  if (code !== 200) {
    const json = JSON.parse(res.getContentText());
    const message = json?.error?.message || res.getContentText();
    throw new Error('OpenAI API error: ' + message);
  }

  const json = JSON.parse(res.getContentText());
  return json.choices[0].message.content;
}

// Script Properties에서 값을 읽어온다.
function getScriptProperty(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

// 주제와 목표로 초안 보고서를 생성한다.
function generateInitialDraft(input) {
  const prompt = [
    'Write a concise draft for the 연구 및 보고서 생성 에이전트.',
    'Topic: ' + input.topic,
    'Goal: ' + getWordLimitGoal(),
    'Requirements:',
    '- Keep total length at or under ' + CONFIG.MAX_WORDS + ' words.',
    '- Use a simple structure: Title, Summary, Key Evidence, Counterpoint, Conclusion.',
    '- Include at least 2 evidence-based claims and one counterpoint.',
    '- Keep practical and readable for demo.',
    '- Output plain text with clear headings.',
  ].join('\n');

  const draft = callOpenAI([
    {
      role: 'system',
      content: 'You are a precise academic writing assistant. Produce structured drafts only.',
    },
    {
      role: 'user',
      content: prompt,
    },
  ], 0.3, 1200);

  return trimToMaxWords(draft, CONFIG.MAX_WORDS);
}

// 보고서 개선을 위한 3가지 선택지를 생성한다.
function generateImprovementOptions(input) {
  const schemaHint = [
    '{',
    '  "A": {"title": "...", "what": "...", "why": "..."},',
    '  "B": {"title": "...", "what": "...", "why": "..."},',
    '  "C": {"title": "...", "what": "...", "why": "..."}',
    '}',
  ].join('\n');

  const prompt = [
    'Given this draft, propose exactly three next revision options.',
    'Topic: ' + input.topic,
    'Goal: ' + input.goal,
    'Recent change summary: ' + input.latestChangeSummary,
    'Draft:',
    input.currentDraft,
    '',
    'Option A must focus on argument quality.',
    'Option B must focus on evidence/citation quality.',
    'Option C must focus on structure and readability.',
    'Return strict JSON only in this shape:',
    schemaHint,
  ].join('\n');

  const raw = callOpenAI([
    {
      role: 'system',
      content: 'You are an academic writing coach. Output valid JSON only.',
    },
    {
      role: 'user',
      content: prompt,
    },
  ], 0.3, 1200);

  return parseJsonObject(raw, {
    A: { title: 'Strengthen argument', what: 'Improve thesis logic', why: 'Better coherence' },
    B: { title: 'Add evidence', what: 'Strengthen support', why: 'More credible claims' },
    C: { title: 'Improve structure', what: 'Reorganize sections', why: 'Easier to read' },
  });
}

// 사용자 액션에 따라 보고서 초안을 수정한다.
function reviseDraftByAction(input) {
  let instruction = '';
  if (input.action.type === 'A') {
    instruction = 'Improve argument quality: thesis clarity, claim logic, and counterargument handling.';
  } else if (input.action.type === 'B') {
    instruction = 'Improve evidence quality: add concrete evidence cues, improve claim support, and citation placeholders.';
  } else if (input.action.type === 'C') {
    instruction = 'Improve structure/readability: stronger headings, topic sentences, transitions, and concise style.';
  } else {
    instruction = 'Apply this user request exactly while preserving report integrity: ' + input.action.instruction;
  }

  const prompt = [
    'Revise the draft based on the selected action.',
    'Topic: ' + input.topic,
    'Goal: ' + getWordLimitGoal(),
    'Action: ' + instruction,
    'Constraints:',
    '- Keep total length at or under ' + CONFIG.MAX_WORDS + ' words.',
    '- Keep the same general scope and intent.',
    '- Do not remove key sections unless user explicitly asked.',
    '- Return full revised report text only.',
    '',
    'Current draft:',
    input.currentDraft,
  ].join('\n');

  const revised = callOpenAI([
    {
      role: 'system',
      content: 'You are a careful editor. Return complete revised draft only.',
    },
    {
      role: 'user',
      content: prompt,
    },
  ], 0.3, 1200);

  return trimToMaxWords(revised, CONFIG.MAX_WORDS);
}

// 텍스트를 최대 단어 수로 자른다.
function trimToMaxWords(text, maxWords) {
  const words = String(text || '').trim().split(/\s+/).filter(function(w) {
    return w.length > 0;
  });
  if (words.length <= maxWords) {
    return String(text || '').trim();
  }
  return words.slice(0, maxWords).join(' ') + '\n\n[Trimmed to ' + maxWords + ' words for demo.]';
}

// 두 버전의 초안 사이의 변경 사항을 요약한다.
function summarizeRecentChange(beforeText, afterText) {
  const prompt = [
    'Summarize the latest change between two draft versions.',
    'Return exactly 3 concise bullet lines prefixed with "- ".',
    'Focus on what changed, why it matters, and impact.',
    '',
    'Before:',
    beforeText,
    '',
    'After:',
    afterText,
  ].join('\n');

  const result = callOpenAI([
    {
      role: 'system',
      content: 'You are a diff summarizer. Be concise and specific.',
    },
    {
      role: 'user',
      content: prompt,
    },
  ], 0.2, 300);

  return normalizeBulletSummary(result);
}

// 요약 텍스트를 정규화하여 3개의 불릿 포인트로 만든다.
function normalizeBulletSummary(text) {
  const lines = String(text || '')
    .split('\n')
    .map(function(line) { return line.trim(); })
    .filter(function(line) { return line.length > 0; });

  const bullets = lines
    .map(function(line) {
      return line.indexOf('- ') === 0 ? line : '- ' + line.replace(/^\d+[.)]\s*/, '');
    })
    .slice(0, 3);

  while (bullets.length < 3) {
    bullets.push('- Minor wording and flow adjustments were applied.');
  }

  return bullets.join('\n');
}

// JSON 문자열을 파싱하고 실패 시 기본값을 반환한다.
function parseJsonObject(raw, fallbackValue) {
  try {
    const match = String(raw).match(/\{[\s\S]*\}/);
    if (!match) {
      return fallbackValue;
    }
    return JSON.parse(match[0]);
  } catch (error) {
    return fallbackValue;
  }
}

// 실행 단위를 구분하는 로그 ID를 만든다.
function createRunId() {
  return 'RUN-' + new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + Utilities.getUuid().slice(0, 8);
}

// 제목(주제) 기반으로 안정적인 보고서 ID를 만든다.
function createReportIdFromTopic(topic) {
  const normalized = String(topic || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9가-힣\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

  return normalized || 'untitled-report';
}

// 텍스트의 단어 개수를 센다.
function countWords(text) {
  const normalized = String(text || '').trim();
  if (!normalized) {
    return 0;
  }
  return normalized.split(/\s+/).length;
}

// Google Docs에 보고서 문서를 만들고 초안을 입력한다.
function createResearchDocument(reportId, topic, initialDraft) {
  const folder = getOrCreateFolder(CONFIG.REPORTS_FOLDER_NAME);
  const docName = '[' + reportId + '] ' + topic;
  const doc = DocumentApp.create(docName);
  const docId = doc.getId();

  const body = doc.getBody();
  body.clear();
  body.appendParagraph('연구 및 보고서 생성 에이전트 초안');
  body.appendParagraph('Title: ' + topic);
  body.appendParagraph('Generated: ' + new Date().toLocaleString());
  body.appendParagraph('');
  body.appendParagraph(initialDraft);

  const file = DriveApp.getFileById(docId);
  folder.addFile(file);
  DriveApp.getRootFolder().removeFile(file);

  return docId;
}

// Google Docs에서 본문 텍스트를 읽는다.
function readDocumentText(docId) {
  return DocumentApp.openById(docId).getBody().getText();
}

// Google Docs 본문을 새로운 텍스트로 바꾼다.
function replaceDocumentBody(docId, nextText) {
  const body = DocumentApp.openById(docId).getBody();
  body.clear();
  body.appendParagraph(nextText);
}

// Google Docs 마지막 수정 시각을 ISO 형식으로 반환한다.
function getDocLastUpdatedIso(docId) {
  const updated = DriveApp.getFileById(docId).getLastUpdated();
  return Utilities.formatDate(updated, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
}

// 드라이브에 폴더가 없으면 만들고 있으면 반환한다.
function getOrCreateFolder(name) {
  const found = DriveApp.getFoldersByName(name);
  if (found.hasNext()) {
    return found.next();
  }
  return DriveApp.createFolder(name);
}

// 코칭 이메일을 보낸다.
function sendCoachEmail(input) {
  const subject = '[연구 및 보고서 생성 에이전트 ' + input.reportId + '] 다음 단계 안내';
  const header = input.isNewReport ? 'Draft ready.' : 'Draft loaded.';
  const body = buildReportEmail(input, header);
  GmailApp.sendEmail(input.email, subject, body);
  return getThreadIdBySubject(subject);
}

// 반복 단계의 이메일을 보낸다.
function sendIterationEmail(input) {
  const subject = '[연구 및 보고서 생성 에이전트 ' + input.reportId + '] Iteration ' + input.iteration;
  const header = 'Applied action: ' + input.appliedAction;
  const body = buildReportEmail(input, header);
  GmailApp.sendEmail(input.email, subject, body);
  return getThreadIdBySubject(subject);
}

// 보고서 이메일 본문을 생성한다.
function buildReportEmail(input, headerLine) {
  return [
    '[연구 및 보고서 생성 에이전트]',
    '',
    'Title: ' + input.topic,
    'Length policy: ' + getWordLimitGoal(),
    'Draft: https://docs.google.com/document/d/' + input.docId,
    'Iteration: ' + input.iteration,
    '',
    headerLine,
    'Latest change summary (3 lines):',
    input.latestChangeSummary || input.changeSummary || '',
    '',
    'Current draft:',
    input.currentDraft || '',
    '',
    'Reply with one: A / B / C / NEW: your instruction',
    '',
    'A) ' + input.options.A.title + ' | ' + input.options.A.what,
    'B) ' + input.options.B.title + ' | ' + input.options.B.what,
    'C) ' + input.options.C.title + ' | ' + input.options.C.what,
  ].join('\n');
}

// 주제로 스레드 ID를 찾는다.
function getThreadIdBySubject(subject) {
  const thread = GmailApp.search('subject:"' + subject.replace(/"/g, '') + '" newer_than:1d', 0, 1);
  return thread.length > 0 ? thread[0].getId() : '';
}

// 읽지 않은 답장 메일들을 찾는다.
function findUnreadReplyMessages() {
  const threads = GmailApp.search(CONFIG.REPLY_SEARCH_QUERY, 0, 30);
  const messages = [];

  threads.forEach(function(thread) {
    thread.getMessages().forEach(function(message) {
      if (message.isUnread()) {
        messages.push(message);
      }
    });
  });

  return messages;
}

function getLogSpreadsheet() {
  const existingId = getScriptProperty('RESEARCH_LOG_SPREADSHEET_ID');
  if (existingId) {
    return SpreadsheetApp.openById(existingId);
  }
  const ss = SpreadsheetApp.create(CONFIG.SPREADSHEET_NAME);
  PropertiesService.getScriptProperties().setProperty('RESEARCH_LOG_SPREADSHEET_ID', ss.getId());
  ensureSheetHeaders(ss);
  return ss;
}

// 실행 로그를 기록한다.
function logExecution(runId, level, message) {
  Logger.log(message);
  const ss = getLogSpreadsheet();
  const sheet = getOrCreateSheet(ss, CONFIG.EXEC_LOG_SHEET);
  sheet.appendRow([runId, new Date(), level, message]);
}

// 스프레드시트에 필요한 시트와 헤더를 생성한다.
function ensureSheetHeaders(ss) {
  const reports = getOrCreateSheet(ss, CONFIG.REPORTS_SHEET);
  if (reports.getLastRow() === 0) {
    reports.appendRow([
      'reportId',
      'topic',
      'goal',
      'email',
      'docId',
      'status',
      'lastIteration',
      'gmailThreadId',
      'createdAt',
      'updatedAt',
    ]);
  }

  const changes = getOrCreateSheet(ss, CONFIG.CHANGES_SHEET);
  if (changes.getLastRow() === 0) {
    changes.appendRow([
      'reportId',
      'iteration',
      'timestamp',
      'triggerType',
      'actionType',
      'changeSummary',
      'beforeWordCount',
      'afterWordCount',
      'docRevisionHint',
      'emailThreadId',
    ]);
  }

  const snapshots = getOrCreateSheet(ss, CONFIG.SNAPSHOTS_SHEET);
  if (snapshots.getLastRow() === 0) {
    snapshots.appendRow(['reportId', 'updatedAt', 'snapshotText']);
  }

  const execLog = getOrCreateSheet(ss, CONFIG.EXEC_LOG_SHEET);
  if (execLog.getLastRow() === 0) {
    execLog.appendRow(['runId', 'timestamp', 'level', 'message']);
  }
}

// 시트가 없으면 만들고 있으면 반환한다.
function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

// 보고서를 시트에 저장하거나 업데이트한다.
function upsertReportRow(report) {
  const ss = getLogSpreadsheet();
  ensureSheetHeaders(ss);
  const sheet = ss.getSheetByName(CONFIG.REPORTS_SHEET);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === report.reportId) {
      sheet.getRange(i + 1, 2, 1, 9).setValues([[
        report.topic,
        report.goal,
        report.email,
        report.docId,
        report.status,
        report.lastIteration,
        report.gmailThreadId || '',
        data[i][8] || new Date(),
        new Date(),
      ]]);
      return;
    }
  }

  sheet.appendRow([
    report.reportId,
    report.topic,
    report.goal,
    report.email,
    report.docId,
    report.status,
    report.lastIteration,
    report.gmailThreadId || '',
    new Date(),
    new Date(),
  ]);
}

// 기존 보고서 행을 업데이트한다.
function updateReportRow(reportId, updates) {
  const report = getReportById(reportId);
  if (!report) {
    return;
  }

  upsertReportRow({
    reportId: report.reportId,
    topic: updates.topic || report.topic,
    goal: updates.goal || report.goal,
    email: updates.email || report.email,
    docId: updates.docId || report.docId,
    status: updates.status || report.status,
    lastIteration: typeof updates.lastIteration === 'number' ? updates.lastIteration : report.lastIteration,
    gmailThreadId: updates.gmailThreadId || report.gmailThreadId,
  });
}

// 시트에서 특정 컬럼 값으로 보고서를 찾는다.
function findReportInSheet(columnIndex, searchValue) {
  const ss = getLogSpreadsheet();
  ensureSheetHeaders(ss);
  const sheet = ss.getSheetByName(CONFIG.REPORTS_SHEET);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][columnIndex] === searchValue) {
      return mapReportRow(data[i]);
    }
  }
  return null;
}

function getReportById(reportId) {
  return findReportInSheet(0, reportId);
}

// 시트 행을 보고서 객체로 변환한다.
function mapReportRow(row) {
  return {
    reportId: row[0],
    topic: row[1],
    goal: row[2],
    email: row[3],
    docId: row[4],
    status: row[5],
    lastIteration: Number(row[6] || 1),
    gmailThreadId: row[7] || '',
    createdAt: row[8],
    updatedAt: row[9],
  };
}

// 변경 로그를 시트에 추가한다.
function appendChangeLog(change) {
  const ss = getLogSpreadsheet();
  ensureSheetHeaders(ss);
  const sheet = ss.getSheetByName(CONFIG.CHANGES_SHEET);

  sheet.appendRow([
    change.reportId,
    change.iteration,
    new Date(),
    change.triggerType,
    change.actionType,
    change.changeSummary,
    change.beforeWordCount,
    change.afterWordCount,
    change.docRevisionHint,
    change.emailThreadId || '',
  ]);
}

// Snapshot을 저장하거나 갱신한다.
function setLatestSnapshot(reportId, snapshotText) {
  const ss = getLogSpreadsheet();
  ensureSheetHeaders(ss);
  const sheet = ss.getSheetByName(CONFIG.SNAPSHOTS_SHEET);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === reportId) {
      sheet.getRange(i + 1, 2, 1, 2).setValues([[new Date(), snapshotText]]);
      return;
    }
  }
  sheet.appendRow([reportId, new Date(), snapshotText]);
}

// 최신 snapshot을 가져온다.
function getLatestSnapshot(reportId) {
  const ss = getLogSpreadsheet();
  ensureSheetHeaders(ss);
  const sheet = ss.getSheetByName(CONFIG.SNAPSHOTS_SHEET);
  const data = sheet.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) {
    if (data[i][0] === reportId) {
      return data[i][2] || '';
    }
  }
  return '';
}
