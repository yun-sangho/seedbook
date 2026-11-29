import Capacitor
import Foundation
import UIKit
import UserNotifications

/// 알림 권한의 자세한 상태·조용한 알림(provisional) 요청·휴대폰 알림 설정 열기
/// (apps/mobile/src/lib/native/notification-settings.ts).
///
/// 언제 묻고 무엇을 열지는 웹(JS)이 정한다 — 이 플러그인은 앱 시작 때 아무것도 하지 않는다. 원격 푸시 등록·
/// 보통 권한 팝업은 `@capacitor/push-notifications` 가 한다. 그 플러그인은 provisional 을 "granted" 로만 알려
/// 주므로 조용히 허용된 상태인지는 여기 `status` 로 본다.
@objc(SeedbookNotificationSettingsPlugin)
public class SeedbookNotificationSettingsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedbookNotificationSettingsPlugin"
    public let jsName = "SeedbookNotificationSettings"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestProvisional", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]

    /// "prompt"(아직 묻지 않음) · "denied" · "granted" · "provisional"(조용히 허용) · "ephemeral"(App Clip)
    static func name(of status: UNAuthorizationStatus) -> String {
        switch status {
        case .notDetermined: return "prompt"
        case .denied: return "denied"
        case .authorized: return "granted"
        case .provisional: return "provisional"
        case .ephemeral: return "ephemeral"
        @unknown default: return "prompt"
        }
    }

    private func resolveStatus(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            call.resolve(["status": Self.name(of: settings.authorizationStatus)])
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        resolveStatus(call)
    }

    /// 팝업 없이 알림센터에만 조용히 오는 임시 허용을 받는다. 이미 정한 권한(허용·거절)은 바꾸지 않는다.
    /// 나중에 보통 권한을 요청하면(`PushNotifications.requestPermissions`) 그때 시스템 팝업이 뜬다.
    @objc func requestProvisional(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge, .provisional]) { _, error in
            if let error = error { return call.reject(error.localizedDescription) }
            self.resolveStatus(call)
        }
    }

    /// 휴대폰 설정 앱에서 이 앱의 알림 설정을 연다 (iOS 16 미만은 이 앱의 설정 화면).
    @objc func openSettings(_ call: CAPPluginCall) {
        let urlString: String
        if #available(iOS 16.0, *) {
            urlString = UIApplication.openNotificationSettingsURLString
        } else {
            urlString = UIApplication.openSettingsURLString
        }
        guard let url = URL(string: urlString) else { return call.reject("settings url") }
        DispatchQueue.main.async {
            UIApplication.shared.open(url) { opened in
                call.resolve(["opened": opened])
            }
        }
    }
}
