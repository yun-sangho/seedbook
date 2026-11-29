package ing.boogie.seedbook;

import android.content.res.Configuration;

/**
 * 앱에서 고른 화면 모드("system"·"light"·"dark", apps/mobile/src/components/theme-provider.tsx)로 밝게·어둡게를 정한다.
 * "system" 과 모르는 값은 시스템을 따른다.
 */
final class AppTheme {

    private AppTheme() {}

    static boolean isDark(String theme, int systemUiMode) {
        if ("dark".equals(theme)) return true;
        if ("light".equals(theme)) return false;
        return (systemUiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    /** 시스템 uiMode 에서 밤 모드 비트만 고른 모드로 바꾼 값 (그 모드의 리소스를 고를 때 쓴다). */
    static int uiMode(String theme, int systemUiMode) {
        int night = isDark(theme, systemUiMode) ? Configuration.UI_MODE_NIGHT_YES : Configuration.UI_MODE_NIGHT_NO;
        return (systemUiMode & ~Configuration.UI_MODE_NIGHT_MASK) | night;
    }
}
