package kr.salmuck.followertracker;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/** x.com 에 로그인한 화면에서 팔로워 수와 팔로워 목록을 가져온다. */
public class XActivity extends Activity {
    public static final String EXTRA_HANDLE = "handle", EXTRA_LIST = "list";
    /** 결과는 크기가 클 수 있어 Intent 대신 여기에 담아 MainActivity 가 가져간다. */
    static volatile String lastResult;

    private enum Phase { PROFILE, LIST, DONE }

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Set<String> net = Collections.synchronizedSet(new LinkedHashSet<>());
    private final Set<String> dom = Collections.synchronizedSet(new LinkedHashSet<>());
    private WebView web;
    private TextView status;
    private Button action;
    private String handle, hookJs, scrollJs, countDomJs;
    private boolean wantList, scrollStarted, countApprox;
    private long count = -1;
    private Phase phase = Phase.PROFILE;
    private long lastUi;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        lastResult = null;
        handle = getIntent().getStringExtra(EXTRA_HANDLE);
        wantList = getIntent().getBooleanExtra(EXTRA_LIST, false);
        hookJs = asset("x_hook.js");
        scrollJs = asset("x_scroll.js");
        countDomJs = asset("x_count_dom.js");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF0E1017);
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        int p = dp(10);
        bar.setPadding(dp(14), p, p, p);
        status = new TextView(this);
        status.setTextColor(0xFFF3F1EE);
        status.setTextSize(14);
        bar.addView(status, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        action = new Button(this);
        action.setText("취소");
        action.setOnClickListener(v -> onAction());
        bar.addView(action);
        root.addView(bar);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUserAgentString(s.getUserAgentString().replace("; wv", "").replaceAll("Version/[0-9.]+ ", ""));
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.addJavascriptInterface(new XBridge(), "XBridge");
        boolean docStart = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
        if (docStart) WebViewCompat.addDocumentStartJavaScript(web, hookJs, Collections.singleton("https://x.com"));
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, android.webkit.WebResourceRequest req) {
                return blockAppLink(v, req.getUrl());
            }
            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap f) {
                if (!docStart) v.evaluateJavascript(hookJs, null);
            }
            @Override
            public void onPageFinished(WebView v, String url) {
                if (!docStart) v.evaluateJavascript(hookJs, null);
                onUrl(url);
            }
            @Override
            public void onReceivedError(WebView v, android.webkit.WebResourceRequest req, android.webkit.WebResourceError err) {
                if (req.isForMainFrame() && !"https".equals(req.getUrl().getScheme())) returnToTarget(v);
            }
            @Override
            public void doUpdateVisitedHistory(WebView v, String url, boolean reload) {
                onUrl(url);
            }
        });
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        Insets.pad(root);
        setContentView(root);

        String ck = CookieManager.getInstance().getCookie("https://x.com");
        if (ck == null || !ck.contains("auth_token=")) {
            setStatus("X에 로그인해 주세요. 로그인하면 자동으로 이어서 가져와요.");
            web.loadUrl("https://x.com/i/flow/login");
        } else {
            setStatus("@" + handle + " 프로필을 여는 중…");
            web.loadUrl("https://x.com/" + Uri.encode(handle));
        }
        ui.postDelayed(this::countFallback, 20000);
    }

    /** x.com 이 X 앱 설치(intent://, market://, twitter://)로 보내려 하면 막고 웹에 머문다. */
    private boolean blockAppLink(WebView v, Uri u) {
        String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
        if (scheme.equals("http") || scheme.equals("https")) {
            String host = u.getHost() == null ? "" : u.getHost();
            if (host.endsWith("play.google.com")) { returnToTarget(v); return true; }
            return false;
        }
        if (scheme.equals("intent")) {
            try {
                Intent i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
                String fb = i.getStringExtra("browser_fallback_url");
                if (fb != null && fb.startsWith("https://") && !Uri.parse(fb).getHost().endsWith("play.google.com")) {
                    v.loadUrl(fb);
                    return true;
                }
            } catch (Exception ignored) {}
        }
        returnToTarget(v);
        return true;
    }

    private void returnToTarget(WebView v) {
        String cur = v.getUrl();
        if (cur == null || !cur.startsWith("https://x.com")) {
            v.loadUrl(phase == Phase.LIST ? followersUrl() : "https://x.com/" + Uri.encode(handle));
        }
    }

    private String path(String url) {
        try { return Uri.parse(url).getPath(); } catch (Exception e) { return ""; }
    }

    private void onUrl(String url) {
        if (url == null || phase == Phase.DONE) return;
        String pth = path(url);
        if (pth == null) pth = "";
        if (pth.contains("/login") || pth.contains("/i/flow")) {
            setStatus("X에 로그인해 주세요. 로그인하면 자동으로 이어서 가져와요.");
        } else if (pth.equals("/home")) {
            // 로그인 직후: 다시 대상 프로필로
            web.loadUrl(phase == Phase.LIST ? followersUrl() : "https://x.com/" + Uri.encode(handle));
        } else if (phase == Phase.LIST && pth.toLowerCase().endsWith("/followers") && !scrollStarted) {
            scrollStarted = true;
            setStatus("팔로워 목록을 모으는 중… 화면을 건드리지 마세요");
            action.setText("중단하고 저장");
            ui.postDelayed(() -> web.evaluateJavascript(scrollJs, null), 1500);
        }
    }

    private String followersUrl() { return "https://x.com/" + Uri.encode(handle) + "/followers"; }

    private void gotCount(long c, boolean approx) {
        if (phase == Phase.DONE) return;
        if (count >= 0 && approx) return;
        count = c;
        countApprox = approx;
        if (phase == Phase.PROFILE) {
            if (wantList) {
                phase = Phase.LIST;
                setStatus("팔로워 " + c + "명 확인. 목록 페이지로 이동 중…");
                ui.postDelayed(() -> web.loadUrl(followersUrl()), 1200);
            } else finishWith(false);
        }
    }

    /** 20초 안에 GraphQL 로 수를 못 읽으면 프로필 글자에서 읽어 본다. */
    private void countFallback() {
        if (phase != Phase.PROFILE || count >= 0) return;
        String cur = web.getUrl() == null ? "" : web.getUrl();
        if (cur.contains("/login") || cur.contains("/i/flow")) { ui.postDelayed(this::countFallback, 10000); return; }
        web.evaluateJavascript("(" + countDomJs.trim() + ")(" + JSONObject.quote(handle) + ")", r -> {
            long n = parseCount(r);
            if (n >= 0) gotCount(n, true);
            else {
                setStatus("팔로워 수를 찾지 못했어요. 로그인 상태와 아이디를 확인해 주세요.");
                ui.postDelayed(this::countFallback, 10000);
            }
        });
    }

    static long parseCount(String jsResult) {
        if (jsResult == null) return -1;
        String t = jsResult.replace("\"", "").replace(",", "").trim();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("([0-9]+(?:\\.[0-9]+)?)\\s*(K|M|천|만|억)?", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(t);
        if (!m.find()) return -1;
        double v = Double.parseDouble(m.group(1));
        String u = m.group(2) == null ? "" : m.group(2).toUpperCase();
        switch (u) {
            case "K": case "천": v *= 1e3; break;
            case "만": v *= 1e4; break;
            case "M": v *= 1e6; break;
            case "억": v *= 1e8; break;
        }
        return Math.round(v);
    }

    private void onAction() {
        if (phase == Phase.LIST && scrollStarted) finishWith(true);
        else { phase = Phase.DONE; finishWithError("취소했어요"); }
    }

    private void finishWith(boolean stoppedEarly) {
        if (lastResult != null) return;
        phase = Phase.DONE;
        web.evaluateJavascript("window.__ftStop=1", null);
        try {
            JSONObject o = new JSONObject();
            o.put("handle", handle);
            o.put("count", count);
            o.put("approx", countApprox);
            if (wantList) {
                Set<String> src;
                synchronized (net) { src = net.isEmpty() ? dom : net; }
                JSONArray a = new JSONArray();
                synchronized (src) { for (String n : src) a.put(n); }
                o.put("list", a);
                o.put("partial", stoppedEarly);
            }
            lastResult = o.toString();
        } catch (Exception e) {
            lastResult = "{\"error\":\"결과를 만들지 못했어요\"}";
        }
        setResult(RESULT_OK);
        finish();
    }

    private void finishWithError(String msg) {
        try { lastResult = new JSONObject().put("handle", handle).put("error", msg).toString(); } catch (Exception ignored) {}
        setResult(RESULT_OK);
        finish();
    }

    @Override
    public void onBackPressed() {
        if (phase != Phase.LIST && web.canGoBack()) web.goBack();
        else onAction();
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        CookieManager.getInstance().flush();
        web.destroy();
        super.onDestroy();
    }

    private void setStatus(String s) { ui.post(() -> status.setText(s)); }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private String asset(String name) {
        try (InputStream in = getAssets().open(name)) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }

    private void listProgress() {
        long now = System.currentTimeMillis();
        if (now - lastUi < 400) return;
        lastUi = now;
        int n = Math.max(net.size(), dom.size());
        setStatus("팔로워 목록 모으는 중: " + n + (count > 0 ? " / " + count : "") + "명");
    }

    class XBridge {
        @JavascriptInterface public String handle() { return handle; }
        @JavascriptInterface public void count(double c) { ui.post(() -> gotCount((long) c, false)); }
        @JavascriptInterface public void followers(String csv) {
            if (phase != Phase.LIST) return;
            for (String n : csv.split(",")) if (!n.isEmpty()) net.add(n);
            listProgress();
        }
        @JavascriptInterface public void domFollowers(String csv) {
            if (phase != Phase.LIST) return;
            for (String n : csv.split(",")) if (!n.isEmpty() && !n.equalsIgnoreCase(handle)) dom.add(n);
            listProgress();
        }
        @JavascriptInterface public int size() { return Math.max(net.size(), dom.size()); }
        @JavascriptInterface public void done() { ui.post(() -> { if (phase == Phase.LIST) finishWith(false); }); }
    }
}
