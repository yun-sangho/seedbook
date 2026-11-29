import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// WebView 배경을 화면 모드에 맞춘다. 스크롤 가장자리 효과(iOS 26+)가 이 색을 상태바 뒤에 비춘다.
///
/// `AppBackground` 는 밝게·어둡게 두 색을 가진 색이라 창의 화면 모드를 따른다. 앱에서 화면 모드를 고르면
/// (설정 → 화면 모드, `src/components/theme-provider.tsx`) 웹이 Capacitor 코어 SystemBars 로 상태바 글자색을
/// 바꾸고(`src/lib/native/system-bars.ts`), 그 호출이 여기 `setStatusBarStyle` 로 온다. 그 값으로 창의 화면 모드도
/// 같이 정한다 — 그러지 않으면 시스템이 어둡고 앱이 "밝게"일 때 상태바 뒤에 어두운 띠가 비친다.
/// 웹 쪽 코드나 플러그인을 더하지 않으므로, 이 코드가 없는 옛 바이너리에서도 웹은 그대로 돈다.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        let background = UIColor(named: "AppBackground")
        webView?.backgroundColor = background
        webView?.scrollView.backgroundColor = background
    }

    override func setStatusBarStyle(_ statusBarStyle: UIStatusBarStyle) {
        let style = MainViewController.interfaceStyle(for: statusBarStyle)
        // 이 화면(WebView·스플래시·탭바)과, 시트·알림창 같은 띄운 화면까지 같은 모드가 되게 창에도 건다.
        overrideUserInterfaceStyle = style
        view.window?.overrideUserInterfaceStyle = style
        super.setStatusBarStyle(statusBarStyle)
    }

    /// SystemBars 의 글자색 → 화면 모드. `DARK`(밝은 글자)는 어두운 화면, `LIGHT`(어두운 글자)는 밝은 화면,
    /// `DEFAULT` 는 시스템을 따른다.
    static func interfaceStyle(for statusBarStyle: UIStatusBarStyle) -> UIUserInterfaceStyle {
        switch statusBarStyle {
        case .lightContent: return .dark
        case .darkContent: return .light
        default: return .unspecified
        }
    }
}
