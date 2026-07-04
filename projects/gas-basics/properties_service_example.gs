// 새 스프레드시트를 만들고 ID를 Script Properties에 저장
function createAndSaveSheet() {
  const sheet = SpreadsheetApp.create('my-data');
  const sheetId = sheet.getId();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', sheetId);
  Logger.log('저장됨: ' + sheetId);
}

// Script Properties에서 ID를 읽어 스프레드시트 열기
function openSavedSheet() {
  const sheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  const sheet = SpreadsheetApp.openById(sheetId);
  Logger.log('열림: ' + sheet.getName());
}
