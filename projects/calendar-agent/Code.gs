const OPENAI_API_KEY = 'OPENAI_API_KEY';
const OPENCLAW_WEBHOOK_SECRET_KEY = 'OPENCLAW_WEBHOOK_SECRET';
const CALENDAR_LOG_SPREADSHEET_ID_KEY = 'CALENDAR_LOG_SPREADSHEET_ID';
const EXECUTION_LOG_SHEET_NAME = 'execution_log';
const MODEL = 'gpt-4o-mini';
const DEFAULT_DURATION_MINUTES = 60;
const ENABLE_REAL_CREATE_IN_TEST = true;
const TEST_EVENT_TITLE_PREFIX = '[TEST]';
const DUPLICATE_EVENT_WINDOW_MS = 60000;
const FORM_PROCESS_OPTIONS = { skipIfDuplicate: true, logSource: 'FORM' };
const TEST_PROCESS_OPTIONS = { titlePrefix: TEST_EVENT_TITLE_PREFIX, skipIfDuplicate: true, logSource: 'TEST' };
const WEBHOOK_PROCESS_OPTIONS = { skipIfDuplicate: true, logSource: 'WEBHOOK' };

// 양식 제출 이벤트를 받아 일정을 등록한다.
function onFormSubmit(e) {
  const runId = createRunId();
  try {
    processCalendarInput(runId, e.values[1], FORM_PROCESS_OPTIONS);
  } catch (error) {
    log(runId, 'ERROR', '실행 실패: ' + error.message);
  }
}

// OpenClaw 같은 외부 호출을 받아 일정을 등록한다.
function doPost(e) {
  const runId = createRunId();
  try {
    const payload = readWebhookPayload(e);
    if (!payload.input) throw new Error('필수 필드 input이 없습니다.');
    if (payload.secret !== getScriptProperty(OPENCLAW_WEBHOOK_SECRET_KEY)) {
      throw new Error('웹훅 인증 실패');
    }
    const event = processCalendarInput(runId, payload.input, WEBHOOK_PROCESS_OPTIONS);
    if (!event) {
      log(runId, 'WARN', '[WEBHOOK] 파싱 실패 또는 생성되지 않음');
      return buildJsonResponse(422, { ok: false, runId, message: '파싱 실패' });
    }
    return buildJsonResponse(200, {
      ok: true, runId,
      event: { title: event.title, date: event.date, startTime: event.startTime,
               endTime: event.endTime || null, duration: event.duration || DEFAULT_DURATION_MINUTES }
    });
  } catch (error) {
    log(runId, 'ERROR', '[WEBHOOK] 실패: ' + error.message);
    return buildJsonResponse(400, { ok: false, runId, message: error.message });
  }
}

// 예시 문장으로 파싱 후 테스트 일정을 생성한다.
function testCalendarAgent() {
  const runId = createRunId();
  if (!ENABLE_REAL_CREATE_IN_TEST) {
    log(runId, 'INFO', '[TEST] 실일정 생성 비활성화 상태');
    return;
  }
  processCalendarInput(runId, '내일 오전 10시에 회의', TEST_PROCESS_OPTIONS);
}

// 외부 웹훅 요청 본문(JSON)을 읽고 파싱한다.
function readWebhookPayload(e) {
  const raw = (e && e.postData && e.postData.contents) || '';
  if (!raw) throw new Error('요청 본문이 비어 있습니다.');
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error('요청 본문 JSON 파싱 실패');
  }
}

// 실행 로그를 시트와 Logger에 함께 기록한다.
function log(runId, level, message) {
  Logger.log(message);
  const sheet = getExecutionLogSheet();
  if (!sheet) {
    Logger.log('로그 시트 기록 생략: 스프레드시트 컨텍스트를 찾지 못했습니다.');
    return;
  }
  if (sheet.getLastRow() === 0) sheet.appendRow(['시간', 'run_id', 'level', 'message']);
  sheet.appendRow([new Date(), runId, level, message]);
}

// 실행 로그 시트를 찾거나 생성한다. 웹훅 컨텍스트에서도 안전하게 동작한다.
function getExecutionLogSheet() {
  const scriptProperties = PropertiesService.getScriptProperties();
  const configuredSpreadsheetId = scriptProperties.getProperty(CALENDAR_LOG_SPREADSHEET_ID_KEY);
  if (configuredSpreadsheetId) {
    try {
      const configuredSpreadsheet = SpreadsheetApp.openById(configuredSpreadsheetId);
      return configuredSpreadsheet.getSheetByName(EXECUTION_LOG_SHEET_NAME) ||
        configuredSpreadsheet.insertSheet(EXECUTION_LOG_SHEET_NAME);
    } catch (error) {
      Logger.log('저장된 CALENDAR_LOG_SPREADSHEET_ID를 열 수 없습니다: ' + error.message);
      scriptProperties.deleteProperty(CALENDAR_LOG_SPREADSHEET_ID_KEY);
    }
  }

  const activeSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (activeSpreadsheet) {
    scriptProperties.setProperty(CALENDAR_LOG_SPREADSHEET_ID_KEY, activeSpreadsheet.getId());
    return activeSpreadsheet.getSheetByName(EXECUTION_LOG_SHEET_NAME) ||
      activeSpreadsheet.insertSheet(EXECUTION_LOG_SHEET_NAME);
  }

  try {
    const activeForm = FormApp.getActiveForm();
    if (activeForm && typeof activeForm.getDestinationId === 'function') {
      const destinationId = activeForm.getDestinationId();
      if (destinationId) {
        scriptProperties.setProperty(CALENDAR_LOG_SPREADSHEET_ID_KEY, destinationId);
        const destinationSpreadsheet = SpreadsheetApp.openById(destinationId);
        return destinationSpreadsheet.getSheetByName(EXECUTION_LOG_SHEET_NAME) ||
          destinationSpreadsheet.insertSheet(EXECUTION_LOG_SHEET_NAME);
      }
    }
  } catch (error) {
    Logger.log('활성 Form 컨텍스트를 사용할 수 없습니다: ' + error.message);
  }

  return null;
}

// Script Properties에서 값을 읽어온다.
function getScriptProperty(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value && key === OPENCLAW_WEBHOOK_SECRET_KEY) {
    throw new Error('스크립트 속성 OPENCLAW_WEBHOOK_SECRET 설정이 필요합니다.');
  }
  return value;
}

// JSON 응답을 생성한다.
function buildJsonResponse(status, data) {
  return ContentService.createTextOutput(JSON.stringify({ status, ...data }))
    .setMimeType(ContentService.MimeType.JSON);
}

// 실행 단위를 구분하기 위한 로그 ID를 생성한다.
function createRunId() {
  return Utilities.getUuid();
}

// 입력 문장을 파싱하고 캘린더에 생성한다.
function processCalendarInput(runId, input, options) {
  const sourceTag = '[' + (options.logSource || 'RUN') + ']';
  log(runId, 'INFO', sourceTag + ' 요청 수신: ' + input);
  
  const event = parseCalendarEvent(input);
  if (!event) {
    log(runId, 'WARN', sourceTag + ' 일정 파싱 실패');
    return null;
  }
  
  if (options.titlePrefix) {
    event.title = options.titlePrefix.trim() + ' ' + event.title;
  }
  
  if (options.skipIfDuplicate && hasDuplicateEvent(event)) {
    log(runId, 'INFO', sourceTag + ' 중복 일정 감지로 생성 건너뜀: ' + event.title);
    return event;
  }
  
  createCalendarEvent(event);
  log(runId, 'INFO', sourceTag + ' 캘린더 등록 완료: ' + event.title);
  return event;
}

// 같은 제목/시작 시각 일정이 이미 있으면 중복으로 본다.
function hasDuplicateEvent(event) {
  const start = new Date(event.date + 'T' + event.startTime);
  const window = DUPLICATE_EVENT_WINDOW_MS;
  const candidates = CalendarApp.getDefaultCalendar()
    .getEvents(new Date(start.getTime() - window), new Date(start.getTime() + window), { search: event.title });
  return candidates.some(c => c.getTitle() === event.title && c.getStartTime().getTime() === start.getTime());
}

// 기본 캘린더에 일정을 생성한다.
function createCalendarEvent(event) {
  const start = new Date(event.date + 'T' + event.startTime);
  const end = event.endTime ?
    new Date(event.date + 'T' + event.endTime) :
    new Date(start.getTime() + (event.duration || DEFAULT_DURATION_MINUTES) * 60000);
  CalendarApp.getDefaultCalendar().createEvent(event.title, start, end);
}

// 자연어 일정 문장을 구조화된 일정 정보로 변환한다.
function parseCalendarEvent(input) {
  try {
    const apiKey = getScriptProperty(OPENAI_API_KEY);
    if (!apiKey) return null;
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const response = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + apiKey },
      payload: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: buildCalendarPrompt(input, today) }],
        max_tokens: 300,
        temperature: 0.3
      }),
      muteHttpExceptions: true
    });
    const responseCode = response.getResponseCode();
    if (responseCode !== 200) {
      Logger.log('API 오류: ' + responseCode);
      return null;
    }
    const result = JSON.parse(response.getContentText());
    const content = result.choices?.[0]?.message?.content;
    if (!content) {
      Logger.log('응답 해석 실패');
      return null;
    }
    const event = JSON.parse(content);
    if (!event || !event.date || !event.startTime) {
      Logger.log('필수 필드가 없습니다');
      return null;
    }
    return event;
  } catch (error) {
    Logger.log('파싱 에러: ' + error.message);
    return null;
  }
}

// 일정 문장을 JSON 형식으로 변환하도록 모델에 지시한다.
function buildCalendarPrompt(input, today) {
  return `일정을 분석해서 JSON으로만 반환해. 마크다운은 쓰지마.
오늘 날짜: ${today}
입력: "${input}"

{
  "title": "제목",
  "date": "YYYY-MM-DD",
  "startTime": "HH:mm",
  "duration": ${DEFAULT_DURATION_MINUTES},
  "endTime": "HH:mm"
}

규칙:
- "내일" = 오늘 날짜(${today}) 기준 다음 날
- "오전 10시" = 10:00
- "오후 2시" = 14:00
- 시간이 없으면 09:00
- 기간이 없으면 ${DEFAULT_DURATION_MINUTES}분`;
}