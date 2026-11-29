package ing.boogie.seedbook;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.res.Configuration;
import org.junit.Test;

public class AppThemeTest {

    private static final int SYSTEM_DARK = Configuration.UI_MODE_TYPE_NORMAL | Configuration.UI_MODE_NIGHT_YES;
    private static final int SYSTEM_LIGHT = Configuration.UI_MODE_TYPE_NORMAL | Configuration.UI_MODE_NIGHT_NO;

    @Test
    public void followsTheSystemWhenTheAppFollowsTheSystem() {
        assertTrue(AppTheme.isDark("system", SYSTEM_DARK));
        assertFalse(AppTheme.isDark("system", SYSTEM_LIGHT));
    }

    @Test
    public void lightChoiceStaysLightOnADarkSystem() {
        assertFalse(AppTheme.isDark("light", SYSTEM_DARK));
    }

    @Test
    public void darkChoiceStaysDarkOnALightSystem() {
        assertTrue(AppTheme.isDark("dark", SYSTEM_LIGHT));
    }

    @Test
    public void unknownChoiceFollowsTheSystem() {
        assertTrue(AppTheme.isDark("sepia", SYSTEM_DARK));
        assertFalse(AppTheme.isDark(null, SYSTEM_LIGHT));
    }

    @Test
    public void uiModeKeepsTheDeviceTypeAndSwapsOnlyTheNightBits() {
        assertEquals(SYSTEM_LIGHT, AppTheme.uiMode("light", SYSTEM_DARK));
        assertEquals(SYSTEM_DARK, AppTheme.uiMode("dark", SYSTEM_LIGHT));
        assertEquals(SYSTEM_DARK, AppTheme.uiMode("system", SYSTEM_DARK));
    }
}
