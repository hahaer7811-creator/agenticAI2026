function createLog() {
  const today = Utilities.formatDate(
    new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const id = Utilities.getUuid();
  Logger.log(today + " : " + id);
}
