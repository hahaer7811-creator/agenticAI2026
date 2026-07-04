function readEmail() {
  const threads = GmailApp.getInboxThreads(0, 5);
  Logger.log("메일 " + threads.length + "개를 읽었습니다");
}
