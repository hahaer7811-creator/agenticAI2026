const CONFIG = {
  DECISIONS_SHEET_NAME: '의사결정_기록',
  MODEL: 'gpt-4o-mini',
};

const PERSONAS = {
  optimist: {
    name: '🚀 낙관론자 (기회 활용가)',
    role: 'opportunity-seeker',
    focus: '빠른 행동, 가치 창출, 성장 가능성',
  },
  pessimist: {
    name: '⚠️ 비관론자 (위험 관리자)',
    role: 'risk-manager',
    focus: '잠재 위험, 부작용, 피해 최소화',
  },
  realist: {
    name: '📊 현실론자 (데이터 분석가)',
    role: 'data-driven',
    focus: '객관적 지표, 구체적 수치, 의사결정 기준',
  },
};

// Form 제출을 받아 3개 페르소나의 질문을 생성하고 발송한다.
function onFormSubmit(e) {
  const runId = createRunId();
  try {
    ensureSpreadsheetContext(e);
    const request = readDecisionRequest(e);
    const decisionId = createDecisionId();
    
    logExecution(runId, 'INFO', '의사결정 요청 수신: ' + decisionId + ' / ' + request.topic);
    
    // 3개 페르소나가 각각 질문 생성
    const questions = generatePersonaQuestions(request.topic);
    
    // 의사결정 기록 저장 (상태: QUESTIONS_SENT)
    saveDecisionRequest(decisionId, request);
    savePersonaQuestions(decisionId, questions);
    
    // 이메일로 질문 발송
    sendQuestionsEmail(decisionId, request, questions);
    updateDecisionStatus(decisionId, 'QUESTIONS_SENT');
    
    logExecution(runId, 'INFO', '질문 발송 완료: ' + decisionId + ' / ' + request.email);
  } catch (error) {
    logExecution(runId, 'ERROR', '의사결정 질문 생성 실패: ' + error.message);
    Logger.log('오류: ' + error.message);
  }
}

// 폼 제출 이벤트에서 응답 스프레드시트 ID를 확보해 Script Properties에 저장한다.
function ensureSpreadsheetContext(e) {
  try {
    if (!e || !e.source || typeof e.source.getDestinationId !== 'function') {
      return;
    }

    let destinationId = '';
    try {
      destinationId = e.source.getDestinationId();
    } catch (destinationError) {
      // 응답 대상이 아직 없는 Form은 예외를 던질 수 있다.
      destinationId = '';
    }

    if (!destinationId) {
      const responseSheet = SpreadsheetApp.create('의사결정_응답_시트');
      e.source.setDestination(FormApp.DestinationType.SPREADSHEET, responseSheet.getId());
      destinationId = responseSheet.getId();
    }

    setScriptProperty('DECISIONS_SPREADSHEET_ID', destinationId);
  } catch (error) {
    Logger.log('⚠️ 스프레드시트 컨텍스트 저장 실패: ' + error.message);
  }
}

// Form 응답에서 의사결정 주제와 이메일을 추출한다.
function readDecisionRequest(e) {
  const itemResponses = e.response.getItemResponses();
  const topic = getItemResponseText(itemResponses, ['어떤 고민', '의사결정', '결정', '고민'], 0);
  const email = getItemResponseText(itemResponses, ['이메일', 'email', 'mail'], 1);

  if (!topic || !email) {
    throw new Error('Form 응답에서 주제/이메일을 찾지 못했습니다. 질문 제목과 필수값을 확인하세요.');
  }

  return {
    topic: topic,
    email: email,
    timestamp: e.response.getTimestamp(),
  };
}

// 질문 제목 키워드로 응답을 찾고, 없으면 fallbackIndex를 사용한다.
function getItemResponseText(itemResponses, titleKeywords, fallbackIndex) {
  const normalizedKeywords = (titleKeywords || []).map(function(k) {
    return String(k).toLowerCase();
  });

  for (let i = 0; i < itemResponses.length; i++) {
    const item = itemResponses[i].getItem();
    const title = String(item.getTitle() || '').toLowerCase();
    const isMatched = normalizedKeywords.some(function(keyword) {
      return title.indexOf(keyword) !== -1;
    });

    if (isMatched) {
      return String(itemResponses[i].getResponse() || '').trim();
    }
  }

  if (typeof fallbackIndex === 'number' && itemResponses[fallbackIndex]) {
    return String(itemResponses[fallbackIndex].getResponse() || '').trim();
  }

  return '';
}

// 3개 페르소나가 각각의 관점에서 질문을 생성한다.
function generatePersonaQuestions(topic) {
  const questions = {};
  Object.keys(PERSONAS).forEach(function(personaKey) {
    const persona = PERSONAS[personaKey];
    const prompt = buildQuestionGenerationPrompt(topic, persona);
    const response = callOpenAI(prompt);
    questions[personaKey] = parseJsonResponse(response, { questions: [] });
  });
  return questions;
}

// 각 페르소나의 질문 생성용 프롬프트를 구성한다.
function buildQuestionGenerationPrompt(topic, persona) {
  return `당신은 ${persona.name}입니다.
다음 의사결정 주제에 대해 ${persona.focus}를(를) 중심으로 깊이 있는 질문 2개를 생성하세요:

의사결정 주제: ${topic}

질문은 사용자가 고민해야 할 핵심 요소를 드러내야 합니다.
다음 JSON 형식으로 정확히 반환하세요:
{
  "questions": [
    {"questionId": "Q1", "question": "질문 텍스트"},
    {"questionId": "Q2", "question": "질문 텍스트"}
  ]
}`;
}

// API 응답에서 JSON을 파싱하고 실패 시 기본값을 반환한다.
function parseJsonResponse(response, fallback) {
  try {
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    Logger.log('⚠️ JSON 파싱 실패: ' + response.substring(0, 100));
    return fallback || {};
  }
}

// 읽지 않은 답장 메일들을 처리한다.
function processDecisionReplies() {
  const runId = createRunId();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    logExecution(runId, 'WARN', '다른 실행이 진행 중이어서 이번 실행은 건너뜀');
    return;
  }

  try {
  const messages = findUnreadReplyMessages();
  logExecution(runId, 'INFO', '의사결정 답장 처리 시작: ' + messages.length + '건');
  
  messages.forEach(function(message) {
    try {
      processReplyMessage(message, runId);
    } catch (error) {
      logExecution(runId, 'ERROR', '답장 처리 실패: ' + error.message);
    }
  });
  } finally {
    lock.releaseLock();
  }
}

// 한 건의 답장 메일을 처리하고 분석 결과를 발송한다.
function processReplyMessage(message, runId) {
  const messageId = message.getId();
  if (isMessageProcessed(messageId)) {
    logExecution(runId, 'INFO', '이미 처리된 답장 건너뜀: ' + messageId);
    message.markRead();
    return;
  }

  // 답장에서 의사결정 ID 추출
  const decisionId = extractDecisionIdFromSubject(message.getSubject());
  if (!decisionId) {
    Logger.log('⚠️ 의사결정 ID를 찾을 수 없습니다.');
    return;
  }
  
  // 기존 의사결정 데이터 로드
  const decisionData = loadDecisionData(decisionId);
  if (!decisionData) {
    Logger.log('⚠️ 의사결정 데이터를 찾을 수 없습니다: ' + decisionId);
    return;
  }
  
  // 답장 내용에서 사용자 답변 파싱
  const userAnswers = parseUserAnswersFromEmail(message.getPlainBody());
  
  logExecution(runId, 'INFO', '사용자 답변 파싱 완료: ' + decisionId);
  
  // 3개 페르소나 각각 분석 수행
  const analysis = synthesizePersonaAnalysis(decisionData.topic, userAnswers);
  
  logExecution(runId, 'INFO', '3개 페르소나 분석 완료: ' + decisionId);
  
  // 종합 분석 결과 저장
  savePersonaAnalysis(decisionId, analysis);
  
  // 결과 이메일 발송
  sendAnalysisEmail(decisionData.email, decisionId, decisionData.topic, analysis);
  updateDecisionStatus(decisionId, 'ANALYSIS_SENT');
  markMessageProcessed(messageId);
  
  // 답장 메일 읽음 표시
  message.markRead();
  
  logExecution(runId, 'INFO', '종합 분석 발송 완료: ' + decisionId);
}

// 이메일 주제에서 의사결정 ID를 추출한다.
function extractDecisionIdFromSubject(subject) {
  const match = subject.match(/\[의사결정 (DEC-[^\]]+)\]/);
  return match ? match[1] : null;
}

// 이메일 본문에서 사용자 답변을 파싱한다.
function parseUserAnswersFromEmail(emailBody) {
  const answers = {
    optimist: [],
    pessimist: [],
    realist: []
  };

  // 메일 본문을 줄 단위로 읽으면서 현재 페르소나 섹션을 추적한다.
  let currentPersona = null;
  const lines = String(emailBody || '').split('\n');

  lines.forEach(function(rawLine) {
    const line = rawLine.trim();
    if (!line) {
      return;
    }

    const personaFromHeader = detectPersonaFromLine(line);
    if (personaFromHeader) {
      currentPersona = personaFromHeader;
      return;
    }

    if (!currentPersona) {
      return;
    }

    const answerText = extractAnswerText(line);
    if (answerText) {
      answers[currentPersona].push(answerText);
    }
  });
  
  return answers;
}

// 답장 줄에서 어떤 페르소나 섹션인지 판별한다.
function detectPersonaFromLine(line) {
  if (line.indexOf('🚀') !== -1 || line.indexOf('낙관론자') !== -1) {
    return 'optimist';
  }
  if (line.indexOf('⚠️') !== -1 || line.indexOf('비관론자') !== -1) {
    return 'pessimist';
  }
  if (line.indexOf('📊') !== -1 || line.indexOf('현실론자') !== -1) {
    return 'realist';
  }
  return null;
}

// 번호/라벨 형식에서 실제 답변 텍스트만 추출한다.
function extractAnswerText(line) {
  const numbered = line.match(/^\d+[\.)]\s*(.+)$/);
  if (numbered) {
    return numbered[1].trim();
  }

  const qLabel = line.match(/^Q\d+\s*[:：]\s*(.+)$/i);
  if (qLabel) {
    return qLabel[1].trim();
  }

  return null;
}

// 3개 페르소나가 각각의 관점에서 분석을 수행한다.
function synthesizePersonaAnalysis(topic, userAnswers) {
  const analysis = {};
  Object.keys(PERSONAS).forEach(function(personaKey) {
    const persona = PERSONAS[personaKey];
    const prompt = buildAnalysisPrompt(topic, persona, userAnswers[personaKey]);
    const response = callOpenAI(prompt);
    const raw = parseJsonResponse(response, { score: 0, analysis: '', concerns: '', conditions: '' });
    analysis[personaKey] = normalizePersonaAnalysis(raw);
  });
  return analysis;
}

// 모델 응답을 안전한 분석 스키마로 정규화한다.
function normalizePersonaAnalysis(raw) {
  const source = raw || {};
  return {
    score: normalizeScore(source.score),
    analysis: String(source.analysis || ''),
    concerns: String(source.concerns || ''),
    conditions: String(source.conditions || ''),
  };
}

// 점수 값을 숫자(0~10)로 정규화한다.
function normalizeScore(value) {
  const num = Number(value);
  if (!isFinite(num)) {
    return 0;
  }
  return Math.max(0, Math.min(10, Math.round(num)));
}

// 각 페르소나의 분석용 프롬프트를 구성한다.
function buildAnalysisPrompt(topic, persona, userAnswers) {
  return `당신은 ${persona.name}입니다.
다음 의사결정 주제에 대해 사용자의 답변을 분석하고 의견을 제시하세요:

의사결정: ${topic}

사용자의 답변:
${userAnswers.map(function(a, i) { return (i+1) + '. ' + a; }).join('\n')}

당신의 관점(${persona.focus})에서:
1. 점수 (0-10): 이 답변들을 고려할 때, 당신이 주는 점수
2. 분석: 당신의 관점에서 이 결정을 어떻게 평가하는가?
3. 우려사항: 당신이 경고하고 싶은 위험 요소
4. 조건: 이 결정이 현명할 조건들

다음 JSON 형식으로 정확히 반환하세요:
{
  "score": 숫자,
  "analysis": "분석 텍스트",
  "concerns": "우려 사항",
  "conditions": "의사결정 조건"
}`;
}

// 3개 페르소나의 질문을 포함한 이메일을 발송한다.
function sendQuestionsEmail(decisionId, request, questions) {
  let emailBody = `[의사결정 지원 시스템]\n\n당신의 결정: ${request.topic}\n\n`;
  emailBody += `다음 3가지 관점에서 질문이 제시됩니다.\n`;
  emailBody += `각 질문에 솔직하게 답변해주세요. 답장을 보내면 종합 분석 결과를 드립니다.\n\n`;
  emailBody += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  Object.keys(PERSONAS).forEach(function(personaKey) {
    const q = questions[personaKey];
    emailBody += `${PERSONAS[personaKey].name}\n`;
    emailBody += q.questions.map((q, i) => (i+1) + '. ' + q.question).join('\n') + '\n\n';
  });
  
  emailBody += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  emailBody += `아래처럼 각 섹션별로 답변을 기록하여 회신하세요:\n\n`;
  emailBody += `🚀 낙관론자 (기회 활용가)\n1. [답변]\n2. [답변]\n\n`;
  emailBody += `⚠️ 비관론자 (위험 관리자)\n1. [답변]\n2. [답변]\n\n`;
  emailBody += `📊 현실론자 (데이터 분석가)\n1. [답변]\n2. [답변]\n`;
  
  GmailApp.sendEmail(
    request.email,
    '[의사결정 ' + decisionId + '] ' + request.topic,
    emailBody
  );
}

// 종합 분석 결과를 이메일로 발송한다.
function sendAnalysisEmail(userEmail, decisionId, topic, analysis) {
  const avgScore = Math.round((analysis.optimist.score + analysis.pessimist.score + analysis.realist.score) / 3);
  const recommendation = buildOverallRecommendation(avgScore);
  const scoreSpread = Math.max(analysis.optimist.score, analysis.pessimist.score, analysis.realist.score) - Math.min(analysis.optimist.score, analysis.pessimist.score, analysis.realist.score);
  const consensus = scoreSpread <= 2 ? '높음' : (scoreSpread <= 4 ? '중간' : '낮음');
  
  let emailBody = `[의사결정 분석 결과]\n\n주제: ${topic}\n\n`;
  emailBody += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  emailBody += `📌 종합 요약 (Top-Down)\n`;
  emailBody += `- 최종 권고: ${recommendation}\n`;
  emailBody += `- 평균 점수: ${avgScore}/10\n`;
  emailBody += `- 관점 일치도: ${consensus} (점수 편차 ${scoreSpread})\n\n`;
  emailBody += `핵심 해석:\n`;
  emailBody += `세 페르소나 관점을 종합하면, 현재 결정은 평균 ${avgScore}/10 수준입니다. `;
  emailBody += `아래 개별 분석에서 우려사항과 조건을 먼저 확인한 뒤 실행 여부를 확정하세요.\n\n`;
  emailBody += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  emailBody += `🧩 개별 AI 관점 상세\n\n`;
  
  Object.keys(PERSONAS).forEach(function(personaKey) {
    const a = analysis[personaKey];
    emailBody += `${PERSONAS[personaKey].name} 점수: ${a.score}/10\n`;
    emailBody += `분석: ${a.analysis}\n우려: ${a.concerns}\n조건: ${a.conditions}\n\n`;
  });
  
  emailBody += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  emailBody += `최종 한 줄 결론: ${recommendation}\n`;
  
  GmailApp.sendEmail(
    userEmail,
    '[의사결정 분석완료] ' + topic,
    emailBody
  );
}

// 평균 점수 기반으로 최종 권고 문구를 생성한다.
function buildOverallRecommendation(avgScore) {
  if (avgScore >= 7) {
    return '✅ 진행 권장: 세 관점이 전반적으로 긍정적입니다.';
  }
  if (avgScore >= 5) {
    return '⚠️ 조건부 진행: 우려사항/조건을 충족할 때 진행하세요.';
  }
  return '❌ 보류 권장: 리스크가 높아 추가 검토가 필요합니다.';
}

// 읽지 않은 답장 메일들을 찾는다.
function findUnreadReplyMessages() {
  const threads = GmailApp.search('is:unread subject:Re:[의사결정');
  const messages = [];
  
  threads.forEach(function(thread) {
    const msgs = thread.getMessages();
    msgs.forEach(function(msg) {
      if (msg.isUnread()) {
        messages.push(msg);
      }
    });
  });
  
  return messages;
}

// 의사결정 요청 정보를 시트에 저장한다.
function saveDecisionRequest(decisionId, request) {
  const sheet = getOrCreateSheet(CONFIG.DECISIONS_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      '의사결정ID',
      '타임스탬프',
      '주제',
      '사용자이메일',
      '상태',
      '질문생성시간',
      '분석완료시간',
      '페르소나점수'
    ]);
  }
  
  sheet.appendRow([
    decisionId,
    request.timestamp || new Date(),
    request.topic,
    request.email,
    'INITIATED',
    '',
    '',
    ''
  ]);
}

// 페르소나 질문들을 시트에 저장한다.
function savePersonaQuestions(decisionId, questions) {
  const sheet = getOrCreateSheet('의사결정_질문_' + decisionId);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['페르소나', '질문ID', '질문내용']);
  }
  
  Object.keys(PERSONAS).forEach(function(personaKey) {
    const q = questions[personaKey];
    q.questions.forEach(function(question) {
      sheet.appendRow([
        PERSONAS[personaKey].name,
        question.questionId,
        question.question
      ]);
    });
  });
}

// 페르소나 분석 결과를 시트에 저장한다.
function savePersonaAnalysis(decisionId, analysis) {
  const sheet = getOrCreateSheet('의사결정_분석_' + decisionId);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['페르소나', '점수', '분석', '우려사항', '의사결정조건']);
  }
  
  Object.keys(PERSONAS).forEach(function(personaKey) {
    const a = analysis[personaKey];
    sheet.appendRow([
      PERSONAS[personaKey].name,
      a.score,
      a.analysis,
      a.concerns,
      a.conditions
    ]);
  });
}

// 의사결정의 상태를 업데이트한다.
function updateDecisionStatus(decisionId, status) {
  const sheet = getOrCreateSheet(CONFIG.DECISIONS_SHEET_NAME);
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === decisionId) {
      sheet.getRange(i + 1, 5).setValue(status);
      if (status === 'QUESTIONS_SENT') {
        sheet.getRange(i + 1, 6).setValue(new Date());
      } else if (status === 'ANALYSIS_SENT') {
        sheet.getRange(i + 1, 7).setValue(new Date());
      }
      break;
    }
  }
}

// 기존 의사결정 데이터를 로드한다.
function loadDecisionData(decisionId) {
  try {
    const summarySheet = getSpreadsheet().getSheetByName(CONFIG.DECISIONS_SHEET_NAME);
    if (!summarySheet) {
      Logger.log('⚠️ 요약 시트가 없습니다: ' + CONFIG.DECISIONS_SHEET_NAME);
      return null;
    }
    const data = summarySheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] === decisionId) {
        return {
          topic: data[i][2],
          email: data[i][3],
        };
      }
    }
  } catch (e) {
    Logger.log('⚠️ 의사결정 데이터 로드 실패: ' + e.message);
  }
  
  return null;
}

// 시트가 없으면 만들고 있으면 반환한다.
function getOrCreateSheet(sheetName) {
  const spreadsheet = getSpreadsheet();
  let sheet = spreadsheet.getSheetByName(sheetName);
  
  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }
  
  return sheet;
}

// 실행 컨텍스트(폼 트리거/시간 트리거)에 맞는 스프레드시트를 찾는다.
function getSpreadsheet() {
  // 1) 스프레드시트 바인딩 컨텍스트
  const activeSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (activeSpreadsheet) {
    return activeSpreadsheet;
  }

  // 2) 폼 바인딩 스크립트: 폼의 응답 시트 목적지 사용
  const activeForm = FormApp.getActiveForm();
  if (activeForm) {
    let destinationId = '';
    try {
      destinationId = activeForm.getDestinationId();
    } catch (destinationError) {
      // 응답 대상이 아직 없는 Form은 예외를 던질 수 있다.
      destinationId = '';
    }

    if (destinationId) {
      setScriptProperty('DECISIONS_SPREADSHEET_ID', destinationId);
      return SpreadsheetApp.openById(destinationId);
    }

    // 응답 시트가 아직 없으면 자동 생성 후 연결
    const responseSheet = SpreadsheetApp.create('의사결정_응답_시트');
    activeForm.setDestination(FormApp.DestinationType.SPREADSHEET, responseSheet.getId());
    setScriptProperty('DECISIONS_SPREADSHEET_ID', responseSheet.getId());
    return responseSheet;
  }

  // 3) 독립 스크립트: Script Property의 스프레드시트 ID 사용
  const spreadsheetId = getScriptProperty('DECISIONS_SPREADSHEET_ID');
  if (spreadsheetId) {
    return SpreadsheetApp.openById(spreadsheetId);
  }

  throw new Error(
    '스프레드시트를 찾을 수 없습니다. Form 바인딩 스크립트에서 실행하거나 Script Property DECISIONS_SPREADSHEET_ID를 설정하세요.'
  );
}

// Script Properties에서 값을 읽어온다.
function getScriptProperty(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

// Script Properties에 값을 저장한다.
function setScriptProperty(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
}

// 메시지 중복 처리를 막기 위한 프로퍼티 키를 만든다.
function getProcessedMessageKey(messageId) {
  return 'PROCESSED_MSG_' + messageId;
}

// 이미 처리한 메시지인지 확인한다.
function isMessageProcessed(messageId) {
  return getScriptProperty(getProcessedMessageKey(messageId)) === '1';
}

// 메시지를 처리 완료로 표시한다.
function markMessageProcessed(messageId) {
  setScriptProperty(getProcessedMessageKey(messageId), '1');
}

// OpenAI API를 호출하여 의사결정 분석을 수행한다.
function callOpenAI(prompt) {
  const apiKey = getScriptProperty('OPENAI_API_KEY');
  if (!apiKey) {
    Logger.log('❌ OPENAI_API_KEY가 설정되지 않았습니다.');
    return '에러: API 키 미설정';
  }
  
  const url = 'https://api.openai.com/v1/chat/completions';
  
  const payload = {
    model: CONFIG.MODEL,
    messages: [
      {
        role: 'system',
        content: '당신은 의사결정 분석 전문가입니다. 명확하고 구조화된 분석을 제공하세요.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.7,
    max_tokens: 1500,
  };
  
  const options = {
    method: 'post',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + apiKey,
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  };
  
  try {
    const response = UrlFetchApp.fetch(url, options);
    const result = JSON.parse(response.getContentText());
    
    if (response.getResponseCode() !== 200) {
      Logger.log('❌ OpenAI API 에러: ' + (result.error?.message || response.getContentText()));
      return '에러: ' + (result.error?.message || '알 수 없는 에러');
    }
    
    return result.choices[0].message.content;
  } catch (error) {
    Logger.log('❌ 네트워크 에러: ' + error);
    return '에러: ' + error.toString();
  }
}

// 의사결정 ID를 생성한다 (DEC-YYYYMMDD-HHMMSS-XXXXX 형식).
function createDecisionId() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  
  return 'DEC-' + year + month + day + '-' + hours + minutes + seconds + '-' + random;
}

// 실행 ID를 생성한다 (RUN-HHMMSS-XXXXX 형식).
function createRunId() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  
  return 'RUN-' + hours + minutes + seconds + '-' + random;
}

// 실행 로그를 기록한다.
function logExecution(runId, level, message) {
  try {
    const sheet = getOrCreateSheet('실행_로그');
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(['Timestamp', 'RunID', 'Level', 'Message']);
    }
    
    sheet.appendRow([
      new Date().toISOString(),
      runId,
      level,
      message
    ]);
  } catch (error) {
    Logger.log('[LOG_FALLBACK] ' + error.message);
  }
  
  Logger.log('[' + level + '] ' + message);
}

// 수동 실행용: 핵심 설정과 접근 권한을 빠르게 점검한다.
function testSetupHealthCheck() {
  const runId = createRunId();
  try {
    const spreadsheet = getSpreadsheet();
    const decisionsSheet = getOrCreateSheet(CONFIG.DECISIONS_SHEET_NAME);
    const logSheet = getOrCreateSheet('실행_로그');
    const unreadCount = findUnreadReplyMessages().length;
    const hasOpenAiKey = !!getScriptProperty('OPENAI_API_KEY');

    const summary = {
      ok: true,
      runId: runId,
      spreadsheetId: spreadsheet.getId(),
      spreadsheetName: spreadsheet.getName(),
      decisionsSheet: decisionsSheet.getName(),
      logSheet: logSheet.getName(),
      unreadReplies: unreadCount,
      openAiKeyConfigured: hasOpenAiKey,
    };

    logExecution(runId, 'INFO', '설정 점검 완료: ' + JSON.stringify(summary));
    Logger.log(JSON.stringify(summary, null, 2));
    return summary;
  } catch (error) {
    logExecution(runId, 'ERROR', '설정 점검 실패: ' + error.message);
    Logger.log('설정 점검 실패: ' + error.message);
    return {
      ok: false,
      runId: runId,
      error: error.message,
    };
  }
}

// 수동 실행용: 답장 파서가 예상대로 동작하는지 샘플로 확인한다.
function testParseUserAnswersSample() {
  const sample = [
    '🚀 낙관론자 (기회 활용가)',
    '1. 성능 향상으로 영상 편집 시간이 30% 단축될 것 같습니다.',
    '2. 작업 대기 시간이 줄어 하루 1시간 이상 절약 가능해요.',
    '',
    '⚠️ 비관론자 (위험 관리자)',
    '1. 초기 구매 비용이 높고, 수리비 부담이 큽니다.',
    '2. 일부 윈도우 전용 프로그램은 대체가 필요합니다.',
    '',
    '📊 현실론자 (데이터 분석가)',
    '1. 3년 총 소유비용은 맥북이 조금 높지만 중고가 방어가 됩니다.',
    '2. 주 사용 툴은 대부분 맥OS에서 정상 동작합니다.',
  ].join('\n');

  const parsed = parseUserAnswersFromEmail(sample);
  Logger.log(JSON.stringify(parsed, null, 2));
  return parsed;
}

// 수동 실행용: 시간 트리거 대신 즉시 답장 처리 함수를 실행한다.
function testRunReplyProcessorNow() {
  processDecisionReplies();
}
