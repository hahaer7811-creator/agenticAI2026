const OPENAI_API_KEY_PROPERTY = 'OPENAI_API_KEY';
const DATA_SPREADSHEET_ID_PROPERTY = 'DATA_SPREADSHEET_ID';
const MODEL = 'gpt-4o-mini';
const QUIZ_QUESTION_COUNT = 3;
const TESTS_SHEET_NAME = '퀴즈요청';
const QUESTIONS_SHEET_NAME = '퀴즈문항';
const REPLIES_SHEET_NAME = '답장기록';
const GRADES_SHEET_NAME = '채점결과';
const EXECUTION_LOG_SHEET_NAME = '실행로그';
const QUIZ_EMAIL_SUBJECT_PREFIX = '[학습 퀴즈]';
const FEEDBACK_EMAIL_SUBJECT_PREFIX = '[학습 피드백]';

// 폼 제출을 받아 퀴즈를 만들고 학생에게 이메일로 보낸다.
function onFormSubmit(e) {
  const runId = createRunId();
  try {
    const request = readQuizRequest(e);
    createAndSendQuiz(runId, request);
  } catch (error) {
    log(runId, 'ERROR', '퀴즈 생성 실패: ' + error.message);
  }
}

// 수동 테스트용으로 예시 퀴즈를 바로 발송한다.
function sendSampleQuiz() {
  const runId = createRunId();
  try {
    const request = {
      studentName: '테스트 학생',
      studentEmail: Session.getEffectiveUser().getEmail(),
      topic: '미국 역사',
      difficulty: '보통'
    };
    createAndSendQuiz(runId, request);
    log(runId, 'INFO', '샘플 퀴즈 발송 완료');
  } catch (error) {
    log(runId, 'ERROR', '샘플 퀴즈 발송 실패: ' + error.message);
  }
}

// 퀴즈 생성, 저장, 발송 통합 함수
function createAndSendQuiz(runId, request) {
  const testId = createTestId();
  log(runId, 'INFO', '퀴즈 요청 수신: ' + testId + ' / ' + request.topic);
  const quiz = generateQuiz(request.topic, request.difficulty);
  saveQuizRequest(testId, request);
  saveQuizQuestions(testId, request.studentEmail, quiz);
  sendQuizEmail(testId, request, quiz);
  updateQuizRequestStatus(testId, 'SENT');
  log(runId, 'INFO', '퀴즈 발송 완료: ' + testId + ' / ' + request.studentEmail);
}

// 읽지 않은 답장 메일을 찾아 채점하고 피드백을 보낸다.
function processQuizReplies() {
  const runId = createRunId();
  try {
    const messages = findUnreadReplyMessages();
    log(runId, 'INFO', '답장 처리 시작: ' + messages.length + '건');
    messages.forEach(function(message) {
      processReplyMessage(message, runId);
    });
  } catch (error) {
    log(runId, 'ERROR', '답장 배치 처리 실패: ' + error.message);
  }
}

// 폼 응답에서 학생 정보와 주제를 읽는다.
function readQuizRequest(e) {
  const itemResponses = e.response.getItemResponses();
  return {
    studentName: getItemResponseText(itemResponses, ['이름', 'student name', 'name'], 0),
    studentEmail: getItemResponseText(itemResponses, ['이메일', 'email', 'mail'], 1),
    topic: getItemResponseText(itemResponses, ['주제', 'topic', '학습 주제', '과목'], 2),
    difficulty: getItemResponseText(itemResponses, ['난이도', 'difficulty', '레벨'], 3)
  };
}

// 질문 제목 키워드로 응답을 찾고, 없으면 fallbackIndex를 사용한다.
function getItemResponseText(itemResponses, titleKeywords, fallbackIndex) {
  const normalizedKeywords = (titleKeywords || []).map(function(keyword) {
    return String(keyword).toLowerCase();
  });

  for (let i = 0; i < itemResponses.length; i++) {
    const item = itemResponses[i].getItem();
    const title = String(item.getTitle() || '').toLowerCase();
    const matched = normalizedKeywords.some(function(keyword) {
      return title.indexOf(keyword) !== -1;
    });
    if (matched) {
      return String(itemResponses[i].getResponse() || '').trim();
    }
  }

  if (typeof fallbackIndex === 'number' && itemResponses[fallbackIndex]) {
    return String(itemResponses[fallbackIndex].getResponse() || '').trim();
  }

  return '';
}

// 주제와 난이도에 맞는 3문항 퀴즈를 만든다.
function generateQuiz(topic, difficulty) {
  const prompt = buildQuizPrompt(topic, difficulty);
  const content = callOpenAI(prompt);
  const quiz = parseJsonResponse(content);
  validateQuiz(quiz);
  return quiz;
}

// 퀴즈 생성용 프롬프트를 한국어로 만든다.
function buildQuizPrompt(topic, difficulty) {
  return `주제와 난이도에 맞는 학습용 단답형 퀴즈를 JSON으로만 만들어줘.
주제: ${topic}
난이도: ${difficulty}
문항 수: ${QUIZ_QUESTION_COUNT}

반드시 아래 형식으로만 반환해.
{
  "title": "퀴즈 제목",
  "questions": [
    {
      "questionId": "Q1",
      "question": "문제 내용",
      "answer": "정답",
      "feedbackGuide": "오답 피드백에 참고할 짧은 해설"
    },
    {
      "questionId": "Q2",
      "question": "문제 내용",
      "answer": "정답",
      "feedbackGuide": "오답 피드백에 참고할 짧은 해설"
    },
    {
      "questionId": "Q3",
      "question": "문제 내용",
      "answer": "정답",
      "feedbackGuide": "오답 피드백에 참고할 짧은 해설"
    }
  ]
}

규칙:
- 학생용 문구는 모두 한국어로 써.
- 문제는 ${difficulty} 난이도에 맞춰.
- 이메일에 답하기 쉽게 짧고 분명한 단답형 문제로 만들어.
- 주제가 넓어도 초보자가 이해할 수 있게 문항을 구체적으로 써.`;
}

// 채점용 프롬프트를 만든다.
function buildGradingPrompt(test, questions, answers) {
  const questionBlock = questions.map(function(question) {
    return [
      question.questionId + ': ' + question.questionText,
      '정답: ' + question.answerKey,
      '해설 참고: ' + question.feedbackGuide,
      '학생 답: ' + (answers[question.questionId] || '')
    ].join('\n');
  }).join('\n\n');

  return `아래 학습 퀴즈 답안을 채점해줘.
주제: ${test.topic}
난이도: ${test.difficulty}

${questionBlock}

아래 JSON으로만 반환해.
{
  "score": 0,
  "total": 3,
  "results": [
    {
      "questionId": "Q1",
      "isCorrect": true,
      "studentAnswer": "학생 답",
      "correctAnswer": "정답",
      "feedback": "짧고 친절한 피드백"
    },
    {
      "questionId": "Q2",
      "isCorrect": false,
      "studentAnswer": "학생 답",
      "correctAnswer": "정답",
      "feedback": "짧고 친절한 피드백"
    },
    {
      "questionId": "Q3",
      "isCorrect": false,
      "studentAnswer": "학생 답",
      "correctAnswer": "정답",
      "feedback": "짧고 친절한 피드백"
    }
  ],
  "mistakeSummary": "전체적으로 어떤 실수가 있었는지 2문장 이내"
}

규칙:
- 학생에게 보여줄 문구는 한국어로 써.
- 부분적으로 맞은 답은 문맥상 정답이면 맞다고 판단해.
- 피드백은 짧고 친절하게 써.`;
}

// OpenAI에 요청을 보내고 응답 텍스트를 돌려준다.
function callOpenAI(prompt) {
  const apiKey = getScriptProperty(OPENAI_API_KEY_PROPERTY);
  if (!apiKey) throw new Error('스크립트 속성에 OPENAI_API_KEY가 없습니다.');
  
  const response = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + apiKey },
    payload: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: '너는 초보 학습자를 위한 퀴즈 생성 및 채점 도우미야. 요청된 JSON 형식을 반드시 지켜.'
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.4,
      max_tokens: 1400
    }),
    muteHttpExceptions: true
  });
  
  if (response.getResponseCode() !== 200) {
    throw new Error('OpenAI 호출 실패: ' + response.getResponseCode());
  }
  const result = JSON.parse(response.getContentText());
  const content = result.choices?.[0]?.message?.content;
  if (!content) throw new Error('OpenAI 응답 본문이 비어 있습니다.');
  return content;
}

// Script Properties에서 값을 읽어온다.
function getScriptProperty(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

// 응답 텍스트에서 JSON을 추출해 파싱한다.
function parseJsonResponse(content) {
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('JSON 형식을 찾지 못했습니다.');
  return JSON.parse(match[0]);
}

// 생성된 퀴즈가 필수 필드를 갖췄는지 확인한다.
function validateQuiz(quiz) {
  if (!quiz?.questions || quiz.questions.length !== QUIZ_QUESTION_COUNT) {
    throw new Error('퀴즈 문항 수가 올바르지 않습니다.');
  }
}

// 채점 결과가 필수 필드를 갖췄는지 확인한다.
function validateGradingResult(grading) {
  if (!grading?.results || grading.results.length !== QUIZ_QUESTION_COUNT) {
    throw new Error('채점 결과 형식이 올바르지 않습니다.');
  }
}

// 테스트 ID와 학생 정보를 시트에 저장한다.
function saveQuizRequest(testId, request) {
  appendRow(TESTS_SHEET_NAME, ['생성시각', 'testId', 'studentName', 'studentEmail', 'topic', 'difficulty', 'status'], [
    new Date(), testId, request.studentName, request.studentEmail, request.topic, request.difficulty, 'CREATED'
  ]);
}

// 생성한 문항과 정답 정보를 시트에 저장한다.
function saveQuizQuestions(testId, studentEmail, quiz) {
  const header = ['생성시각', 'testId', 'studentEmail', 'questionId', 'questionText', 'answerKey', 'feedbackGuide'];
  quiz.questions.forEach(function(question) {
    appendRow(QUESTIONS_SHEET_NAME, header, [
      new Date(), testId, studentEmail, question.questionId, question.question, question.answer, question.feedbackGuide
    ]);
  });
}

// 학생 답장 원문을 시트에 저장한다.
function saveReplyRecord(testId, studentEmail, parsedReply, rawBody) {
  appendRow(REPLIES_SHEET_NAME, ['수신시각', 'testId', 'studentEmail', 'Q1', 'Q2', 'Q3', 'rawBody'], [
    new Date(), testId, studentEmail, parsedReply.answers.Q1 || '', parsedReply.answers.Q2 || '', parsedReply.answers.Q3 || '', rawBody
  ]);
}

// 채점 결과를 시트에 저장한다.
function saveGradeRecord(testId, studentEmail, grading) {
  const resultMap = {};
  grading.results.forEach(r => resultMap[r.questionId] = r.isCorrect ? '정답' : '오답');
  appendRow(GRADES_SHEET_NAME, ['채점시각', 'testId', 'studentEmail', 'score', 'total', 'Q1', 'Q2', 'Q3', 'mistakeSummary'], [
    new Date(), testId, studentEmail, grading.score, grading.total,
    resultMap.Q1 || '', resultMap.Q2 || '', resultMap.Q3 || '', grading.mistakeSummary
  ]);
}

// 학생에게 퀴즈 이메일을 보낸다.
function sendQuizEmail(testId, request, quiz) {
  const subject = QUIZ_EMAIL_SUBJECT_PREFIX + ' ' + testId + ' / ' + request.topic;
  const body = buildQuizEmailBody(testId, request, quiz);
  GmailApp.sendEmail(request.studentEmail, subject, body);
}

// 학생에게 채점 결과 이메일을 보낸다.
function sendFeedbackEmail(test, testId, grading) {
  const subject = FEEDBACK_EMAIL_SUBJECT_PREFIX + ' ' + testId + ' / ' + test.topic;
  const body = buildFeedbackEmailBody(test, testId, grading);
  GmailApp.sendEmail(test.studentEmail, subject, body);
}

// 학생용 퀴즈 이메일 본문을 만든다.
function buildQuizEmailBody(testId, request, quiz) {
  const questionLines = quiz.questions.map(function(question) {
    return question.questionId + '. ' + question.question;
  }).join('\n\n');

  return [
    request.studentName + '님, 안녕하세요.',
    '',
    '요청한 학습 퀴즈를 보냅니다.',
    '테스트 ID: ' + testId,
    '주제: ' + request.topic,
    '난이도: ' + request.difficulty,
    '',
    questionLines,
    '',
    '아래 형식을 그대로 유지해서 이 이메일에 답장해줘.',
    '',
    '테스트 ID: ' + testId,
    'Q1: ',
    'Q2: ',
    'Q3: '
  ].join('\n');
}

// 학생용 채점 결과 이메일 본문을 만든다.
function buildFeedbackEmailBody(test, testId, grading) {
  const resultLines = grading.results.map(function(result) {
    return [
      result.questionId + ': ' + (result.isCorrect ? '정답' : '오답'),
      '내 답: ' + result.studentAnswer,
      '정답: ' + result.correctAnswer,
      '피드백: ' + result.feedback
    ].join('\n');
  }).join('\n\n');

  return [
    test.studentName + '님, 채점이 완료되었습니다.',
    '',
    '테스트 ID: ' + testId,
    '주제: ' + test.topic,
    '점수: ' + grading.score + ' / ' + grading.total,
    '',
    resultLines,
    '',
    '전체 피드백:',
    grading.mistakeSummary
  ].join('\n');
}

// 읽지 않은 답장 메일만 찾는다.
function findUnreadReplyMessages() {
  const threads = GmailApp.search('is:unread subject:"' + QUIZ_EMAIL_SUBJECT_PREFIX + '" newer_than:14d', 0, 20);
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

// 답장 메일 한 건을 읽어 파싱, 채점, 피드백 발송까지 처리한다.
function processReplyMessage(message, runId) {
  try {
    const parsedReply = parseReplyEmail(message.getPlainBody());
    if (!parsedReply) return;

    if (hasGrade(parsedReply.testId)) {
      message.markRead();
      log(runId, 'INFO', '이미 채점된 테스트 건너뜀: ' + parsedReply.testId);
      return;
    }

    const test = getTestById(parsedReply.testId);
    if (!test) {
      log(runId, 'WARN', '알 수 없는 테스트 ID: ' + parsedReply.testId);
      return;
    }

    const questions = getQuestionsByTestId(parsedReply.testId);
    if (!hasAllAnswers(parsedReply.answers)) {
      log(runId, 'WARN', '답장 형식 불완전: ' + parsedReply.testId);
      return;
    }

    const grading = gradeReply(test, questions, parsedReply.answers);
    saveReplyRecord(parsedReply.testId, test.studentEmail, parsedReply, parsedReply.rawBody);
    saveGradeRecord(parsedReply.testId, test.studentEmail, grading);
    sendFeedbackEmail(test, parsedReply.testId, grading);
    updateQuizRequestStatus(parsedReply.testId, 'GRADED');
    message.markRead();
    log(runId, 'INFO', '채점 완료: ' + parsedReply.testId);
  } catch (error) {
    log(runId, 'ERROR', '답장 처리 실패: ' + error.message);
  }
}

// 이메일 본문에서 테스트 ID와 Q1~Q3 답을 추출한다.
function parseReplyEmail(body) {
  const testIdMatch = body.match(/테스트\s*ID\s*:\s*(T-[0-9]{8}-[0-9]{6}(?:-[A-Z0-9]{6})?)/i);
  if (!testIdMatch) {
    return null;
  }

  const answers = {};
  ['Q1', 'Q2', 'Q3'].forEach(function(questionId) {
    const pattern = new RegExp(questionId + '\\s*:\\s*([^\\n\\r]+)', 'i');
    const match = body.match(pattern);
    answers[questionId] = match ? match[1].trim() : '';
  });

  return {
    testId: testIdMatch[1].trim(),
    answers: answers,
    rawBody: body
  };
}

// 답안이 모두 비어 있지 않은지 확인한다.
function hasAllAnswers(answers) {
  return !!(answers.Q1 && answers.Q2 && answers.Q3);
}

// 학생 답안을 LLM으로 채점한다.
function gradeReply(test, questions, answers) {
  const prompt = buildGradingPrompt(test, questions, answers);
  const content = callOpenAI(prompt);
  const grading = parseJsonResponse(content);
  validateGradingResult(grading);
  return grading;
}

// 테스트 ID로 요청 정보를 시트에서 읽는다.
function getTestById(testId) {
  const header = ['생성시각', 'testId', 'studentName', 'studentEmail', 'topic', 'difficulty', 'status'];
  const rows = readSheetRows(TESTS_SHEET_NAME, header);
  return rows.find(row => row.testId === testId) || null;
}

// 테스트 ID에 연결된 문항 정보를 시트에서 읽는다.
function getQuestionsByTestId(testId) {
  const header = ['생성시각', 'testId', 'studentEmail', 'questionId', 'questionText', 'answerKey', 'feedbackGuide'];
  return readSheetRows(QUESTIONS_SHEET_NAME, header).filter(row => row.testId === testId);
}

// 이미 채점된 테스트인지 확인한다.
function hasGrade(testId) {
  const header = ['채점시각', 'testId', 'studentEmail', 'score', 'total', 'Q1', 'Q2', 'Q3', 'mistakeSummary'];
  return readSheetRows(GRADES_SHEET_NAME, header).some(row => row.testId === testId);
}

// 요청 상태를 최신 값으로 갱신한다.
function updateQuizRequestStatus(testId, status) {
  const header = ['생성시각', 'testId', 'studentName', 'studentEmail', 'topic', 'difficulty', 'status'];
  const sheet = getOrCreateSheet(TESTS_SHEET_NAME, header);
  const values = sheet.getDataRange().getValues();
  for (let row = 1; row < values.length; row++) {
    if (values[row][1] === testId) {
      sheet.getRange(row + 1, 7).setValue(status);
      return;
    }
  }
}

// 실행 로그를 시트에 기록한다.
function log(runId, level, message) {
  Logger.log(message);
  try {
    appendRow(EXECUTION_LOG_SHEET_NAME, ['시각', 'runId', 'level', 'message'], [
      new Date(), runId, level, message
    ]);
  } catch (error) {
    Logger.log('로그 시트 기록 생략: ' + error.message);
  }
}

// 테스트 ID를 시각 기반으로 만든다.
function createTestId() {
  const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');
  const suffix = Utilities.getUuid().slice(0, 6).toUpperCase();
  return 'T-' + timestamp + '-' + suffix;
}

// 실행 단위를 구분하는 로그 ID를 만든다.
function createRunId() {
  return Utilities.getUuid();
}

// 시트가 없으면 헤더와 함께 만든다.
function getOrCreateSheet(sheetName, header) {
  const spreadsheet = getDataSpreadsheet();
  let sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(header);
  }
  return sheet;
}

// 폼에 연결된 응답 스프레드시트를 연다.
function getDataSpreadsheet() {
  const scriptProperties = PropertiesService.getScriptProperties();
  const configuredSpreadsheetId = scriptProperties.getProperty(DATA_SPREADSHEET_ID_PROPERTY);
  if (configuredSpreadsheetId) {
    try {
      return SpreadsheetApp.openById(configuredSpreadsheetId);
    } catch (error) {
      // 저장된 ID가 삭제/권한 변경 등으로 유효하지 않으면 자동 복구 경로로 진행한다.
      Logger.log('저장된 DATA_SPREADSHEET_ID를 열지 못해 자동 탐색으로 전환: ' + error.message);
      scriptProperties.deleteProperty(DATA_SPREADSHEET_ID_PROPERTY);
    }
  }

  const activeSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (activeSpreadsheet) {
    const activeSpreadsheetId = activeSpreadsheet.getId();
    scriptProperties.setProperty(DATA_SPREADSHEET_ID_PROPERTY, activeSpreadsheetId);
    return activeSpreadsheet;
  }

  try {
    const form = FormApp.getActiveForm();
    if (form && typeof form.getDestinationId === 'function') {
      const formSpreadsheetId = form.getDestinationId();
      if (formSpreadsheetId) {
        scriptProperties.setProperty(DATA_SPREADSHEET_ID_PROPERTY, formSpreadsheetId);
        return SpreadsheetApp.openById(formSpreadsheetId);
      }
    }
  } catch (error) {
    Logger.log('활성 Form 컨텍스트를 사용할 수 없음: ' + error.message);
  }

  throw new Error('데이터 스프레드시트를 찾지 못했습니다. 스크립트 속성 DATA_SPREADSHEET_ID를 설정해 주세요.');
}

// 시트에 한 줄을 추가한다.
function appendRow(sheetName, header, rowValues) {
  const sheet = getOrCreateSheet(sheetName, header);
  sheet.appendRow(rowValues);
}

// 시트 데이터를 헤더 이름 기준 객체 배열로 읽는다.
function readSheetRows(sheetName, header) {
  const sheet = getOrCreateSheet(sheetName, header);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return [];
  }
  const keys = values[0];
  return values.slice(1).map(function(row) {
    const item = {};
    keys.forEach(function(key, index) {
      item[key] = row[index];
    });
    return item;
  });
}


