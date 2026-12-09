// x.com 페이지 시작 시 주입: X가 받는 GraphQL 응답에서 팔로워 수와 팔로워 아이디를 읽는다.
(function () {
  if (window.__ftHook || typeof XBridge === 'undefined') return;
  window.__ftHook = 1;
  var me = String(XBridge.handle() || '').toLowerCase();
  function walk(o, fn, d) {
    if (!o || typeof o !== 'object' || d > 60) return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i], fn, d + 1); return; }
    if (o.__typename === 'User' || (o.legacy && typeof o.legacy === 'object' && 'followers_count' in o.legacy)) fn(o);
    for (var k in o) walk(o[k], fn, d + 1);
  }
  function onResp(url, txt) {
    if (!/\/graphql\//.test(url)) return;
    var j; try { j = JSON.parse(txt); } catch (e) { return; }
    var isList = /\/(Followers|BlueVerifiedFollowers)(\?|$)/.test(url);
    var names = [];
    walk(j, function (u) {
      var sn = (u.core && u.core.screen_name) || (u.legacy && u.legacy.screen_name);
      if (!sn) return;
      if (sn.toLowerCase() === me) {
        var c = u.legacy && u.legacy.followers_count;
        if (typeof c !== 'number' && u.relationship_counts && u.relationship_counts.followers) c = u.relationship_counts.followers;
        if (typeof c === 'number') XBridge.count(c);
      } else if (isList) names.push(sn);
    }, 0);
    if (names.length) XBridge.followers(names.join(','));
  }
  var of = window.fetch;
  if (of) window.fetch = function (input) {
    return of.apply(this, arguments).then(function (r) {
      try {
        var u = typeof input === 'string' ? input : (input && input.url) || '';
        if (/graphql/.test(u)) r.clone().text().then(function (t) { onResp(u, t); });
      } catch (e) {}
      return r;
    });
  };
  var oo = XMLHttpRequest.prototype.open, os = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__ftU = String(u); return oo.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () {
    var x = this;
    x.addEventListener('load', function () {
      try {
        if (!/graphql/.test(x.__ftU)) return;
        if (x.responseType === '' || x.responseType === 'text') onResp(x.__ftU, x.responseText);
        else if (x.responseType === 'json') onResp(x.__ftU, JSON.stringify(x.response));
      } catch (e) {}
    });
    return os.apply(this, arguments);
  };
})();
