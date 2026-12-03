package ing.boogie.seedbook.plugins;

import android.app.Activity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * Google Play 인앱 업데이트 — 즉시형(IMMEDIATE, 업데이트가 끝날 때까지 Play 가 전체 화면을 맡는다)
 * (apps/mobile/src/lib/native/app-update-sheet.ts). 언제 열지는 웹(JS)이 정한다 — 지원이 끝난 버전이라 업데이트
 * 화면이 뜰 때. Play 에서 받은 앱이 아니거나 Play 에 더 높은 버전이 없거나 즉시형을 쓸 수 없으면 `opened: false` 로
 * 답하고 웹이 Play 스토어 주소로 넘어간다. 사용자가 업데이트를 닫아도 `opened: true` (앱은 업데이트 화면으로 막힌 채다).
 */
@CapacitorPlugin(name = "SeedbookAppUpdate")
public class SeedbookAppUpdatePlugin extends Plugin {

    @PluginMethod
    public void openUpdate(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            resolveOpened(call, false);
            return;
        }
        AppUpdateManager manager = AppUpdateManagerFactory.create(getContext());
        manager
            .getAppUpdateInfo()
            .addOnSuccessListener(info -> start(call, manager, info, activity))
            .addOnFailureListener(error -> resolveOpened(call, false));
    }

    private void start(PluginCall call, AppUpdateManager manager, AppUpdateInfo info, Activity activity) {
        int availability = info.updateAvailability();
        boolean available =
            availability == UpdateAvailability.UPDATE_AVAILABLE ||
            availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS;
        if (!available || !info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
            resolveOpened(call, false);
            return;
        }
        manager
            .startUpdateFlow(info, activity, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build())
            .addOnSuccessListener(resultCode -> resolveOpened(call, true))
            .addOnFailureListener(error -> resolveOpened(call, false));
    }

    private void resolveOpened(PluginCall call, boolean opened) {
        JSObject result = new JSObject();
        result.put("opened", opened);
        call.resolve(result);
    }
}
