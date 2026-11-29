package ing.boogie.seedbook.plugins;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 앱에서 고른 화면 모드(apps/mobile/src/lib/native/system-bars.ts)를 앱 셸에 알린다. 앱 셸은 그 모드로 창 배경을
 * 칠한다 — 옛 WebView 에서 상태바 뒤에 보이는 색이다. iOS 는 SystemBars 호출로 알기 때문에 이 플러그인이 없다
 * (ios/App/App/SceneDelegate.swift).
 */
@CapacitorPlugin(name = "SeedbookAppearance")
public class SeedbookAppearancePlugin extends Plugin {

    @PluginMethod
    public void setTheme(PluginCall call) {
        String theme = call.getString("theme", "system");
        if (!(getActivity() instanceof AppearanceHost host)) {
            call.resolve();
            return;
        }
        getBridge().executeOnMainThread(() -> {
            host.applyAppearance(theme);
            call.resolve();
        });
    }
}
