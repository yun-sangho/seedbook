package ing.boogie.seedbook;

import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import ing.boogie.seedbook.plugins.AppearanceHost;

public class MainActivity extends BridgeActivity implements AppearanceHost {

    /**
     * 앱에서 고른 화면 모드 (설정 → 화면 모드). 웹이 켜질 때와 바꿀 때마다 SeedbookAppearance 로 알려 준다
     * (apps/mobile/src/lib/native/system-bars.ts). 그 전(스플래시)에는 시스템을 따른다.
     */
    private String theme = "system";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyBackground(getResources().getConfiguration());
    }

    /**
     * Capacitor SystemBars(8.6.0)는 DEFAULT 스타일을 시작할 때의 테마로 굳혀서, 앱이 켜진 채 시스템
     * 테마가 바뀌면 상태바 글자색이 이전 테마로 남는다. SystemBars 가 처리한 뒤(super) 고른 화면 모드로 다시
     * 맞춘다 — SystemBars 가 창 배경도 시스템 색으로 되돌리므로 배경도 다시 칠한다.
     */
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        boolean light = !AppTheme.isDark(theme, newConfig.uiMode);
        Window window = getWindow();
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        bars.setAppearanceLightStatusBars(light);
        bars.setAppearanceLightNavigationBars(light);
        applyBackground(newConfig);
    }

    /** 웹이 화면 모드를 골랐다 (SeedbookAppearance, 메인 스레드). */
    @Override
    public void applyAppearance(String theme) {
        this.theme = theme;
        applyBackground(getResources().getConfiguration());
    }

    /**
     * 페이지가 그려지기 전의 WebView 와 시스템 바 뒤 배경. 옛 WebView(140 미만)에서는 SystemBars 가 WebView 를
     * 상태바 아래로 내려서 상태바 뒤에 이 색이 보인다 — 시스템이 아니라 고른 화면 모드의 색이어야 한다.
     */
    private void applyBackground(Configuration configuration) {
        Configuration resolved = new Configuration(configuration);
        resolved.uiMode = AppTheme.uiMode(theme, configuration.uiMode);
        int color = ContextCompat.getColor(createConfigurationContext(resolved), R.color.app_background);
        View decor = getWindow().getDecorView();
        decor.setBackgroundColor(color);
        // WebView 가 없는 기기에서는 bridge 가 없다.
        if (bridge != null) bridge.getWebView().setBackgroundColor(color);
    }
}
