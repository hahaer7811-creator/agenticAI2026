// onEdit: 셀이 수정될 때마다 자동 실행
function onEdit(e) {
  const range = e.range;
  const value = range.getValue();
  Logger.log('수정됨: ' + range.getA1Notation() + ' = ' + value);
}
