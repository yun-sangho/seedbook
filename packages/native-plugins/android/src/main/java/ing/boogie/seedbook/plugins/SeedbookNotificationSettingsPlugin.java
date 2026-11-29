package ing.boogie.seedbook.plugins;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 휴대폰 설정 앱에서 이 앱의 알림 설정을 연다 (apps/mobile/src/lib/native/notification-settings.ts). 언제 열지는
 * 웹(JS)이 정한다. 권한 상태·요청은 `@capacitor/local-notifications` 가 한다 (Android 에는 조용한 알림(provisional)이
 * 없어 iOS 의 status·requestProvisional 은 두지 않는다 — 웹은 없으면 "unimplemented" 로 알고 넘어간다).
 */
@CapacitorPlugin(name = "SeedbookNotificationSettings")
public class SeedbookNotificationSettingsPlugin extends Plugin {

    @PluginMethod
    public void openSettings(PluginCall call) {
        String packageName = getContext().getPackageName();
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, packageName);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        JSObject result = new JSObject();
        try {
            getContext().startActivity(intent);
            result.put("opened", true);
        } catch (RuntimeException error) {
            result.put("opened", false);
        }
        call.resolve(result);
    }
}
