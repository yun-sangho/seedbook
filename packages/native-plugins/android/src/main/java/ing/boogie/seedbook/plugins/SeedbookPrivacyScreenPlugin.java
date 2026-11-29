package ing.boogie.seedbook.plugins;

import android.app.Activity;
import android.os.Build;
import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 최근 앱 화면(앱 전환기) 썸네일에 자산 화면이 보이지 않게 가린다 (apps/mobile/src/lib/native/privacy-screen.ts).
 * 켤지는 웹(JS)이 정한다 — 지금은 앱 잠금을 켰을 때.
 *
 * Android 13+ 는 최근 앱 썸네일만 가린다 (`setRecentsScreenshotEnabled`, 스크린샷은 그대로). 그보다 옛 기기는 그 API 가
 * 없어 `FLAG_SECURE` 로 가린다 — 이때는 스크린샷·화면 녹화도 막힌다.
 */
@CapacitorPlugin(name = "SeedbookPrivacyScreen")
public class SeedbookPrivacyScreenPlugin extends Plugin {

    @PluginMethod
    public void setEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        getBridge().executeOnMainThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                activity.setRecentsScreenshotEnabled(!enabled);
            } else if (enabled) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            }
            call.resolve();
        });
    }
}
