import Capacitor
import Foundation
import StoreKit
import UIKit

/// 앱 안에서 App Store 의 이 앱 페이지를 시트로 연다 (apps/mobile/src/lib/native/app-update-sheet.ts).
///
/// 언제 열지는 웹(JS)이 정한다 — 지원이 끝난 버전이라 업데이트 화면이 뜰 때. 이 플러그인은 앱 시작 때 아무것도
/// 하지 않는다. 시트를 띄우지 못하면(페이지를 못 불러옴 등) `opened: false` 로 답하고 웹이 스토어 주소로 넘어간다.
@objc(SeedbookAppUpdatePlugin)
public class SeedbookAppUpdatePlugin: CAPPlugin, CAPBridgedPlugin, SKStoreProductViewControllerDelegate {
    public let identifier = "SeedbookAppUpdatePlugin"
    public let jsName = "SeedbookAppUpdate"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "openUpdate", returnType: CAPPluginReturnPromise)
    ]

    /// App Store 시트를 띄우면 `opened: true` (사용자가 닫는 것은 기다리지 않는다).
    @objc func openUpdate(_ call: CAPPluginCall) {
        guard let appStoreId = call.getString("appStoreId"), !appStoreId.isEmpty else {
            return call.reject("appStoreId is required")
        }
        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController else {
                return call.resolve(["opened": false])
            }
            let store = SKStoreProductViewController()
            store.delegate = self
            store.loadProduct(withParameters: [SKStoreProductParameterITunesItemIdentifier: appStoreId]) { loaded, _ in
                DispatchQueue.main.async {
                    guard loaded, presenter.presentedViewController == nil else {
                        return call.resolve(["opened": false])
                    }
                    presenter.present(store, animated: true) {
                        call.resolve(["opened": true])
                    }
                }
            }
        }
    }

    public func productViewControllerDidFinish(_ viewController: SKStoreProductViewController) {
        viewController.presentingViewController?.dismiss(animated: true)
    }
}
