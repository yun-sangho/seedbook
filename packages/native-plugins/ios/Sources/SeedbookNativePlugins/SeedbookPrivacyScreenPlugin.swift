import Capacitor
import Foundation
import UIKit

/// 앱 전환기(멀티태스킹) 썸네일에 자산 화면이 보이지 않게 가린다 (apps/mobile/src/lib/native/privacy-screen.ts).
///
/// 켤지는 웹(JS)이 정한다 — 지금은 앱 잠금을 켰을 때. 씬이 비활성으로 바뀌는 순간(`UIScene.willDeactivate`)에는 웹이
/// 화면을 다시 그릴 틈이 없어서 네이티브가 미리 받아 둔 값으로 덮는다. 비활성은 앱 전환기뿐 아니라 제어 센터·
/// 시스템 화면에서도 되므로, 단색 대신 흐림으로 덮어 그 뒤가 비어 보이지 않게 한다.
@objc(SeedbookPrivacyScreenPlugin)
public class SeedbookPrivacyScreenPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedbookPrivacyScreenPlugin"
    public let jsName = "SeedbookPrivacyScreen"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setEnabled", returnType: CAPPluginReturnPromise)
    ]

    private var enabled = false
    private var cover: UIView?

    override public func load() {
        // 씬 기반 앱이라 UIApplication 이 아니라 씬의 활성 변화를 본다 (SceneDelegate).
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(willResignActive),
                           name: UIScene.willDeactivateNotification, object: nil)
        center.addObserver(self, selector: #selector(didBecomeActive),
                           name: UIScene.didActivateNotification, object: nil)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc func setEnabled(_ call: CAPPluginCall) {
        let value = call.getBool("enabled") ?? false
        DispatchQueue.main.async {
            self.enabled = value
            if !value { self.removeCover() }
            call.resolve()
        }
    }

    @objc private func willResignActive() {
        guard enabled, cover == nil, let window = bridge?.viewController?.view.window else { return }
        let blur = UIVisualEffectView(effect: UIBlurEffect(style: .systemMaterial))
        blur.frame = window.bounds
        blur.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        window.addSubview(blur)
        cover = blur
    }

    @objc private func didBecomeActive() {
        removeCover()
    }

    private func removeCover() {
        cover?.removeFromSuperview()
        cover = nil
    }
}
