const OPENAI_API_KEY = 'OPENAI_API_KEY';
const SUMMARY_SPREADSHEET_ID = 'SUMMARY_SPREADSHEET_ID';
const SHEET_NAME = 'Sheet1';
const MAX_THREADS = 5;
const MODEL = 'gpt-4o-mini';

// 최근 메일을 요약하고 시트에 저장한다.
function runEmailSummaryAgent() {
  const threads = GmailApp.getInboxThreads(0, MAX_THREADS);
  const rows = threads.map(thread => summarizeThread(thread));
  saveSummariesToSheet(rows);
}

// 요약 결과를 시트에 저장한다.
function saveSummariesToSheet(rows) {
  if (rows.length === 0) return;
  const sheet = getSummarySheet();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['시간', '메일ID', '제목', '발신자', '날짜', '요약']);
  }
  rows.forEach(row => {
    sheet.appendRow([new Date(), row.threadId, row.subject, row.from, row.date, row.summary]);
  });
}

// 요약 시트를 가져오거나 생성한다.
function getSummarySheet() {
  let spreadsheetId = getScriptProperty(SUMMARY_SPREADSHEET_ID);
  if (!spreadsheetId) {
    const spreadsheet = SpreadsheetApp.create('gmail-summary-agent');
    spreadsheetId = spreadsheet.getId();
    PropertiesService.getScriptProperties().setProperty(SUMMARY_SPREADSHEET_ID, spreadsheetId);
  }
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  return spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
}

// Script Properties에서 값을 읽어온다.
function getScriptProperty(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

// 메일 스레드를 요약용 객체로 변환한다.
function summarizeThread(thread) {
  const message = thread.getMessages().pop();
  return {
    threadId: thread.getId(),
    subject: message.getSubject(),
    from: message.getFrom(),
    date: message.getDate(),
    summary: getSummary(message.getSubject(), message.getPlainBody())
  };
}

// 메일을 OpenAI에 보내 요약을 받는다.
function getSummary(subject, body) {
  try {
    const apiKey = getScriptProperty(OPENAI_API_KEY);
    if (!apiKey) return 'API 키가 없습니다';
    
    const response = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + apiKey },
      payload: JSON.stringify({
        model: MODEL,
        messages: [{
          role: 'user',
          content: 'Summarize this email in 3 bullet points.\n\nSubject: ' + subject + '\n\nBody:\n' + body
        }],
        max_tokens: 200
      }),
      muteHttpExceptions: true
    });
    
    if (response.getResponseCode() !== 200) {
      return 'API 오류: ' + response.getResponseCode();
    }
    const result = JSON.parse(response.getContentText());
    return result.choices?.[0]?.message?.content || '응답 해석 실패';
  } catch (e) {
    return '오류: ' + e.message;
  }
}