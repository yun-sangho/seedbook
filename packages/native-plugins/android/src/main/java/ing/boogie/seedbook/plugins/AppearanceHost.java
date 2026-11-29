package ing.boogie.seedbook.plugins;

/** 앱 셸(apps/mobile MainActivity)이 구현한다 — 웹이 고른 화면 모드로 창 배경을 칠한다. */
public interface AppearanceHost {
    /** @param theme "system"·"light"·"dark". 메인 스레드에서 부른다. */
    void applyAppearance(String theme);
}
