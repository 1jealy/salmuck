package kr.salmuck.followertracker;

import android.os.Build;
import android.view.View;
import android.view.WindowInsets;

/** Android 15부터 앱이 상태바·내비게이션바 아래까지 그려지므로, 그만큼 안쪽 여백을 준다. */
final class Insets {
    private Insets() {}

    static void pad(View root) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            root.setFitsSystemWindows(true);
            return;
        }
        root.setOnApplyWindowInsetsListener((v, in) -> {
            android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
            v.setPadding(b.left, b.top, b.right, b.bottom);
            return WindowInsets.CONSUMED;
        });
    }
}
