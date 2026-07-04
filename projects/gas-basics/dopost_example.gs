// 웹 앱으로 배포하면 외부에서 POST 요청 수신 가능
function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  Logger.log("받은 데이터: " + JSON.stringify(payload));
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
