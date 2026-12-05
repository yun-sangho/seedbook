import ActivityKit
import SwiftUI
import WidgetKit

// 리밸런싱 진행 카드 — 잠금화면 배너와 다이내믹 아일랜드(압축·확장·최소). 받은 글자를 자리에 놓기만 한다
// (문구·어느 거래를 보일지는 앱이 정한다, src/features/rebalancing/utils/live-card.ts). 버튼은 없다 — 누르면 그 리밸런싱
// 화면이 열리고, 기록은 앱에서 한다.
//
// 증권사 앱에 주문을 넣으면서 보는 카드라, 계좌 이름·1주 가격·수량·매도/매수가 한눈에 보이는 것이 먼저다.
// 잠금화면과 펼친 다이내믹 아일랜드는 같은 내용(CardContent)이다.

@main
struct SeedbookLiveActivityBundle: WidgetBundle {
    var body: some Widget {
        RebalancingLiveActivity()
    }
}

struct RebalancingLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RebalancingActivityAttributes.self) { context in
            CardContent(state: context.state)
                .padding(16)
                .foregroundStyle(.white)
                .activityBackgroundTint(Color.black.opacity(0.72))
                .activitySystemActionForegroundColor(.white)
                .widgetURL(URL(string: context.attributes.url))
        } dynamicIsland: { context in
            DynamicIsland {
                // 카메라 왼쪽 계좌 이름, 오른쪽 "1/4".
                DynamicIslandExpandedRegion(.leading) {
                    AccountName(name: context.state.account)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    if let item = context.state.item {
                        Position(label: item.position)
                            .padding(.trailing, 4)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    CardContent(state: context.state, inIsland: true)
                }
            } compactLeading: {
                // 보이는 거래의 종목 코드. 거래를 보이지 않으면(숨기기·다 끝남) 씨드북 로고 (바탕 없이).
                if let item = context.state.item {
                    Text(item.ticker)
                        .font(.caption.bold().monospacedDigit())
                        .lineLimit(1)
                } else {
                    Image("SeedbookMark")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 20, height: 20)
                }
            } compactTrailing: {
                // 보이는 거래의 수량 — 매도 "-7"(파랑), 매수 "+169"(빨강). 거래를 보이지 않으면 "남은 3건".
                if let item = context.state.item, !item.signedQuantity.isEmpty {
                    Text(item.signedQuantity)
                        .font(.caption.bold().monospacedDigit())
                        .foregroundStyle(actionColor(item.action))
                        .lineLimit(1)
                } else {
                    Text(context.state.remainingLabel)
                        .font(.caption.bold())
                        .lineLimit(1)
                }
            } minimal: {
                ProgressRing(done: context.state.done, total: context.state.total)
            }
            .widgetURL(URL(string: context.attributes.url))
        }
    }
}

// 매수 빨강·매도 파랑 — 국내 증권사 앱과 같다 (앱 화면 src/features/rebalancing/utils/trade-tone.ts).
private let buyColor = Color(red: 1.0, green: 0.3, blue: 0.3)
private let sellColor = Color(red: 0.25, green: 0.5, blue: 1.0)
/// 끝난 거래 — "끝남" 배지·진행 고리.
private let doneColor = Color(red: 0.33, green: 0.82, blue: 0.54)

private func actionColor(_ action: String) -> Color {
    action == "sell" ? sellColor : buyColor
}

/// 잠금화면·펼친 다이내믹 아일랜드의 내용 (아일랜드는 맨 위 줄 없이).
///
///   ISA 계좌                           1/4
///   KODEX 미국S&P500               [주문함]
///   주당 22,730원  175주 매도   (175주 매도 는 파랑)
private struct CardContent: View {
    let state: RebalancingActivityAttributes.ContentState
    /// 다이내믹 아일랜드는 계좌 이름·"1/4" 를 카메라 양옆에 따로 둔다. 잠금화면은 같은 모양으로 맨 위 줄에.
    var inIsland = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if !inIsland {
                HStack(alignment: .firstTextBaseline) {
                    AccountName(name: state.title)
                    Spacer(minLength: 8)
                    if let item = state.item {
                        Position(label: item.position)
                    }
                }
            }
            if let item = state.item {
                TradeRow(item: item)
            } else {
                VStack(alignment: .leading, spacing: 2) {
                    Text(state.headline).font(.headline).lineLimit(1)
                    if !state.detail.isEmpty {
                        Text(state.detail).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                    }
                }
            }
        }
    }
}

/// 계좌 이름 — 어느 계좌의 거래인지 증권사 앱의 계좌와 맞춰 본다. 잠금화면 맨 위 줄·다이내믹 아일랜드 카메라 왼쪽에
/// 같은 모양으로 (왼쪽 정렬, 회색).
private struct AccountName: View {
    let name: String

    var body: some View {
        Text(name)
            .font(.subheadline.bold())
            .foregroundStyle(.secondary)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
    }
}

/// 거래 한 건 — 종목 이름, 그 아래 1주 가격과 수량·매도/매수 (수량부터 매도 파랑·매수 빨강).
private struct TradeRow: View {
    let item: RebalancingActivityAttributes.Item

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(item.name)
                    .font(.title3.bold())
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Spacer(minLength: 0)
                if !item.status.isEmpty {
                    StatusBadge(text: item.status, done: item.done)
                }
            }
            // "주당 22,730원 175주 매도" — 증권사 앱에 넣는 순서(가격·수량·매도/매수). 수량·매도/매수는 그 색으로 한 덩어리.
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(item.price)
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    if !item.quantity.isEmpty {
                        Text(item.quantity)
                    }
                    Text(item.actionLabel)
                }
                .foregroundStyle(actionColor(item.action))
            }
            // 종목 이름(title3)보다 한 단계 작게.
            .font(.headline.monospacedDigit())
            .lineLimit(1)
            .minimumScaleFactor(0.7)
        }
    }
}

/// "끝남"(초록)·"주문함"(회색) 배지.
private struct StatusBadge: View {
    let text: String
    let done: Bool

    var body: some View {
        Text(text)
            .font(.caption.bold())
            .foregroundStyle(done ? Color.black : Color.white)
            .lineLimit(1)
            .fixedSize()
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .background(Capsule().fill(done ? doneColor : Color.white.opacity(0.25)))
    }
}

/// "2/3" — 전체 거래 중 몇 번째.
private struct Position: View {
    let label: String

    var body: some View {
        Text(label)
            .font(.subheadline.bold().monospacedDigit())
            .foregroundStyle(.secondary)
    }
}

private struct ProgressRing: View {
    let done: Int
    let total: Int

    var body: some View {
        let fraction = total > 0 ? Double(done) / Double(total) : 0
        ZStack {
            Circle().stroke(Color.white.opacity(0.25), lineWidth: 3)
            Circle()
                .trim(from: 0, to: fraction)
                .stroke(doneColor, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
        .frame(width: 16, height: 16)
    }
}
