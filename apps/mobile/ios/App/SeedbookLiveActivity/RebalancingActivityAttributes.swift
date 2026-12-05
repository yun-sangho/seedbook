import ActivityKit
import Foundation

// 리밸런싱 진행 카드의 데이터 — 앱(플러그인)이 보내고 위젯 익스텐션이 그린다.
//
// 이 파일은 두 곳에서 같은 내용으로 컴파일된다: 위젯 익스텐션(SeedbookLiveActivity)과 로컬 플러그인 패키지
// (packages/native-plugins — SeedbookLiveActivityPlugin). ActivityKit 은 타입 이름으로 짝을 맞추므로 두 사본이 같아야 한다
// (apps/mobile/src/lib/native/live-activity-native.test.ts 가 확인한다).
// 글자는 모두 앱(JS, 문구 카탈로그)이 만든다 — src/features/rebalancing/utils/live-card.ts.

@available(iOS 16.1, *)
public struct RebalancingActivityAttributes: ActivityAttributes {
    /// 카드에 보이는 거래 한 건.
    public struct Item: Codable, Hashable {
        public var name: String
        /// 종목 코드 — 다이내믹 아일랜드 접은 모습 카메라 왼쪽.
        public var ticker: String
        /// "buy" | "sell"
        public var action: String
        public var actionLabel: String
        /// "169주" — 수량을 모르면 빈 문자열.
        public var quantity: String
        /// 다이내믹 아일랜드 접은 모습 오른쪽 — 매도 "-7", 매수 "+169". 모르면 빈 문자열.
        public var signedQuantity: String
        /// "주당 11,830원" (가격을 모르면 "총 50,000원").
        public var price: String
        /// "끝남"·"주문함" 또는 빈 문자열.
        public var status: String
        /// 끝난(체결) 거래 — "끝남" 배지를 초록으로.
        public var done: Bool
        /// "2/3" — 전체 거래 중 몇 번째.
        public var position: String
    }

    public struct ContentState: Codable, Hashable {
        /// "ISA 계좌 리밸런싱 중" — 잠금화면 맨 위.
        public var title: String
        /// "ISA 계좌" — 펼친 다이내믹 아일랜드 카메라 왼쪽.
        public var account: String
        public var done: Int
        public var total: Int
        /// 남은 거래 수 — 거래를 보이지 않을 때(숨기기·다 끝남) 다이내믹 아일랜드 접은 모습 오른쪽 `remainingLabels[remaining]`.
        public var remaining: Int
        public var remainingLabels: [String]
        /// 보이는 거래 — 앱 단계 화면이 보는 거래, 없으면 다음 할 거래. 숨기기·다 끝남이면 nil.
        public var item: Item?
        /// item 이 없을 때의 큰 줄·작은 줄.
        public var headline: String
        public var detail: String

        public var remainingLabel: String {
            remainingLabels.indices.contains(remaining) ? remainingLabels[remaining] : ""
        }
    }

    public var sessionId: String
    /// 카드를 누르면 열 주소 (seedbook://rebalancing/sessions/<id>).
    public var url: String

    public init(sessionId: String, url: String) {
        self.sessionId = sessionId
        self.url = url
    }
}
