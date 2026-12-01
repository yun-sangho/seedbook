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
        BackupFileInbox.deliverOnLaunch(connectionOptions.urlContexts)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
        BackupFileInbox.deliver(URLContexts)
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

/// 백업 파일(.seedbook)을 파일 앱에서 눌러 열면 iOS 는 원본을 제자리로 연다 (`LSSupportsOpeningDocumentsInPlace`).
/// 원본 주소는 이 순간에만 열 수 있는 보안 범위 주소라 웹(JS)이 나중에 읽지 못할 수 있고, 웹은 읽은 파일을 지운다
/// — 그래서 여기서 앱 Inbox(`tmp/<번들 ID>-Inbox/`, 공유 시트 "씨드북으로 열기" 사본과 같은 곳)로 복사하고 그 사본
/// 주소를 Capacitor `appUrlOpen` 으로 넘긴다. 웹은 Inbox 사본만 받는다 (`src/lib/native/backup-file-io.ts`).
/// 원본 주소도 Capacitor 가 그대로 넘기지만 웹이 무시한다.
enum BackupFileInbox {
    static let fileExtension = "seedbook"

    /// 앱이 백업 파일로 켜졌을 때 — 플러그인이 준비된 뒤(첫 화면) 넘긴다. 복사는 지금 한다 (보안 범위가 지금 유효하다).
    static func deliverOnLaunch(_ contexts: Set<UIOpenURLContext>) {
        let copies = contexts.compactMap(copyIfInPlace)
        guard !copies.isEmpty else { return }
        var token: NSObjectProtocol?
        token = NotificationCenter.default.addObserver(forName: .capacitorViewDidAppear, object: nil, queue: .main) { _ in
            if let token {
                NotificationCenter.default.removeObserver(token)
            }
            copies.forEach(open)
        }
    }

    static func deliver(_ contexts: Set<UIOpenURLContext>) {
        contexts.compactMap(copyIfInPlace).forEach(open)
    }

    private static func open(_ url: URL) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }

    /// 제자리로 연 백업 파일이면 Inbox 사본 주소. 아니면(다른 주소, 이미 사본) nil.
    private static func copyIfInPlace(_ context: UIOpenURLContext) -> URL? {
        let url = context.url
        guard url.isFileURL, context.options.openInPlace,
              url.pathExtension.lowercased() == fileExtension else { return nil }
        let scoped = url.startAccessingSecurityScopedResource()
        defer {
            if scoped { url.stopAccessingSecurityScopedResource() }
        }
        let bundleId = Bundle.main.bundleIdentifier ?? "app"
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("\(bundleId)-Inbox", isDirectory: true)
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        let copy = folder.appendingPathComponent(url.lastPathComponent)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            // 파일 앱의 iCloud 파일은 아직 받지 않았을 수 있다 — 조정된 읽기가 받아 온다.
            var coordinationError: NSError?
            var copyError: Error?
            NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinationError) { readable in
                do {
                    try FileManager.default.copyItem(at: readable, to: copy)
                } catch {
                    copyError = error
                }
            }
            if let error = coordinationError ?? copyError { throw error }
            return copy
        } catch {
            NSLog("[seedbook] backup file copy failed: \(error)")
            return nil
        }
    }
}
