import ActivityKit
import Capacitor
import Foundation

/// 리밸런싱 진행 카드(라이브 액티비티 — 잠금화면·다이내믹 아일랜드)를 띄우고 바꾸고 닫는다
/// (apps/mobile/src/lib/native/live-activity.ts). 카드 모양은 앱의 위젯 익스텐션(apps/mobile/ios/App/SeedbookLiveActivity)이
/// 그리고, 내용(글자·순서)은 웹이 정해 보낸다. 카드는 한 장만 — 다른 리밸런싱의 카드를 보이면 앞의 것은 닫는다.
///
/// iOS 16.2 미만에서는 아무것도 하지 않는다 (`status` 가 supported: false). 라이브 액티비티는 앱이 앞에 있을 때만 시작할 수
/// 있다 — 웹은 리밸런싱 화면을 열 때 부르므로 늘 앞이다. 갱신·닫기는 뒤에서도 된다.
@objc(SeedbookLiveActivityPlugin)
public class SeedbookLiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedbookLiveActivityPlugin"
    public let jsName = "SeedbookLiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "current", returnType: CAPPluginReturnPromise)
    ]

    @objc func status(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            call.resolve([
                "supported": true,
                "enabled": ActivityAuthorizationInfo().areActivitiesEnabled
            ])
        } else {
            call.resolve(["supported": false, "enabled": false])
        }
    }

    @objc func show(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve(["shown": false])
            return
        }
        guard let card = call.getObject("card"),
              let payload = try? Self.decodeCard(card) else {
            call.reject("card 가 올바르지 않다")
            return
        }
        Task {
            do {
                try await Self.show(payload, url: Self.appURL(path: payload.path))
                call.resolve(["shown": true])
            } catch {
                call.reject("카드를 띄우지 못했다", nil, error)
            }
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve()
            return
        }
        Task {
            for activity in Activity<RebalancingActivityAttributes>.activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve()
        }
    }

    /// 떠 있는 카드의 세션 — 앱을 다시 켰을 때 이어서 갱신한다.
    @objc func current(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve(["sessionId": NSNull()])
            return
        }
        let live = Activity<RebalancingActivityAttributes>.activities.first {
            $0.activityState == .active || $0.activityState == .stale
        }
        call.resolve(["sessionId": live?.attributes.sessionId ?? NSNull()])
    }

    // MARK: - 카드

    /// 웹이 보낸 카드 (`RebalancingLiveCard`, src/features/rebalancing/utils/live-card.ts).
    @available(iOS 16.2, *)
    struct CardPayload: Decodable {
        var sessionId: String
        var path: String
        var title: String
        var account: String
        var done: Int
        var total: Int
        var remaining: Int
        var remainingLabels: [String]
        var item: RebalancingActivityAttributes.Item?
        var headline: String
        var detail: String
    }

    @available(iOS 16.2, *)
    static func decodeCard(_ card: JSObject) throws -> CardPayload {
        let data = try JSONSerialization.data(withJSONObject: card)
        return try JSONDecoder().decode(CardPayload.self, from: data)
    }

    @available(iOS 16.2, *)
    static func show(_ card: CardPayload, url: String) async throws {
        let state = RebalancingActivityAttributes.ContentState(
            title: card.title,
            account: card.account,
            done: card.done,
            total: card.total,
            remaining: card.remaining,
            remainingLabels: card.remainingLabels,
            item: card.item,
            headline: card.headline,
            detail: card.detail
        )
        let content = ActivityContent(state: state, staleDate: nil)
        var updated = false
        for activity in Activity<RebalancingActivityAttributes>.activities {
            if activity.attributes.sessionId == card.sessionId && !updated
                && (activity.activityState == .active || activity.activityState == .stale) {
                await activity.update(content)
                updated = true
            } else {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        if updated { return }
        _ = try Activity.request(
            attributes: RebalancingActivityAttributes(sessionId: card.sessionId, url: url),
            content: content,
            pushType: nil
        )
    }

    /// 이 앱의 딥링크 주소 — Info.plist 에 등록한 앱 스킴(출시 앱 seedbook, Seedbook Dev 는 seedbook-dev, src/lib/app-link.ts).
    static func appURL(path: String) -> String {
        let types = Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]] ?? []
        let schemes = types.flatMap { $0["CFBundleURLSchemes"] as? [String] ?? [] }
        let scheme = schemes.first { $0.hasPrefix("seedbook") } ?? "seedbook"
        let trimmed = path.hasPrefix("/") ? String(path.dropFirst()) : path
        return "\(scheme)://\(trimmed)"
    }
}
