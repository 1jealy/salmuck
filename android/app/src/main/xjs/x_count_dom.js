// GraphQL에서 못 읽었을 때 프로필 화면 글자에서 팔로워 수를 읽는다 (축약 표기라 근사값일 수 있음).
(function (h) {
  h = h.toLowerCase();
  var a = document.querySelectorAll('a[href]');
  for (var i = 0; i < a.length; i++) {
    var p = (a[i].getAttribute('href') || '').toLowerCase();
    if (p === '/' + h + '/verified_followers' || p === '/' + h + '/followers') return (a[i].innerText || '').replace(/\n/g, ' ');
  }
  return '';
})
