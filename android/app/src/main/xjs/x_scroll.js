// 팔로워 페이지를 천천히 끝까지 스크롤한다. 새 아이디가 한동안 안 늘면 끝으로 본다.
(function () {
  if (window.__ftScroll) return;
  window.__ftScroll = 1;
  var last = -1, idle = 0, retried = 0;
  function domScan() {
    // 각 사용자 칸의 첫 번째 프로필 링크만 (소개글 속 @언급 제외)
    var cells = document.querySelectorAll('[data-testid="UserCell"]'), out = [];
    for (var i = 0; i < cells.length; i++) {
      var a = cells[i].querySelectorAll('a[href^="/"]');
      for (var j = 0; j < a.length; j++) {
        var m = (a[j].getAttribute('href') || '').match(/^\/([A-Za-z0-9_]{1,15})$/);
        if (m) { out.push(m[1]); break; }
      }
    }
    if (out.length) XBridge.domFollowers(out.join(','));
  }
  function retryBtn() {
    var b = document.querySelectorAll('button,[role="button"]');
    for (var i = 0; i < b.length; i++) if (/^(Retry|다시 시도)$/.test((b[i].innerText || '').trim())) return b[i];
    return null;
  }
  function tick() {
    if (window.__ftStop) return;
    domScan();
    var n = XBridge.size();
    if (n === last) idle++; else { idle = 0; last = n; }
    var rb = retryBtn();
    if (rb && retried < 5) { retried++; idle = 0; rb.click(); setTimeout(tick, 8000 + retried * 4000); return; }
    var atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 50;
    if (idle >= (atBottom ? 6 : 10)) { XBridge.done(); return; }
    window.scrollBy(0, Math.round(window.innerHeight * (0.7 + Math.random() * 0.3)));
    setTimeout(tick, 1400 + Math.random() * 1600);
  }
  setTimeout(tick, 3000);
})();
