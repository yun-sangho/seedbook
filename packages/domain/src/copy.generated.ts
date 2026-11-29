// 생성 파일 — 고치지 않는다. 원본은 packages/copy/messages/*.json,
// `pnpm --filter @seedbook/copy generate` 로 다시 만든다 (packages/copy/scripts/catalog.ts).
// database(CJS)·stock-crawler 가 node 로 바로 읽는다 — import 는 같은 패키지 이름(@seedbook/domain/…)으로만.

import { type CopyOptions, type CopyValue, copyText, registerBundledCopy } from "@seedbook/domain/copy-runtime";

registerBundledCopy("ko", {
  accounts_kind_foreign: "해외 투자 계좌",
  accounts_kind_general: "일반 투자 계좌",
  accounts_kind_irp: "IRP 계좌",
  accounts_kind_isa: "ISA 계좌",
  accounts_kind_other: "기타 계좌",
  accounts_kind_pension: "연금저축 계좌",
  accounts_new_default_name: "{kind} {n}",
  accounts_records_count: "{count}건",
  accounts_records_empty: "아직 기록이 없어요.",
  accounts_records_fold: "접기",
  accounts_records_load_failed: "기록을 불러오지 못했어요.",
  accounts_records_more: "기록 {count}건 더 보기",
  accounts_records_note: "평일 장 마감 뒤 그날 종가로 하루에 한 번 기록돼요.",
  common_biometric_enroll_reason: "생체 인증 로그인을 켭니다",
  common_biometric_enroll_title: "생체 인증 로그인 켜기",
  common_biometric_protection_reason: "앱 잠금과 로그인을 켭니다",
  common_biometric_sign_in_reason: "씨드북에 로그인합니다",
  common_biometric_sign_in_title: "씨드북 로그인",
  common_biometric_unlock_title: "씨드북 잠금 해제",
  common_cancel: "취소",
  common_close: "닫기",
  common_confirm: "확인",
  common_go_back: "돌아가기",
  common_login_last_method: "최근에 {provider, select, kakao {카카오로} other {Apple로}} 로그인했어요",
  common_not_found_description: "삭제되었거나 잘못된 링크일 수 있습니다.",
  common_retry: "다시 시도",
  common_zero_won: "0원",
  error_login_account_not_linked: "연결을 해제한 로그인 수단이에요. 계정에 연결해 둔 다른 수단으로 로그인해 주세요.",
  error_login_cancelled: "로그인을 취소했어요.",
  error_login_email_not_found: "이메일을 받지 못해 로그인할 수 없어요. 다시 로그인할 때 이메일 제공에 동의해 주세요.",
  error_login_failed: "로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
  error_login_start_over: "로그인 시간이 지났거나 요청이 끊겼어요. 처음부터 다시 시도해 주세요.",
  error_update_required_action: "업데이트하기",
  error_update_required_description: "이 버전은 더 이상 쓸 수 없어요. 스토어에서 최신 버전으로 업데이트해 주세요. 기기에 저장한 데이터는 그대로 남아 있어요.",
  error_update_required_title: "업데이트가 필요해요",
  notify_repeat_daily: "매일",
  notify_repeat_every_days: "{days}일마다",
  notify_repeat_once: "반복 안 함",
  portfolios_detail_accounts_empty: "연결된 계좌가 없어요. 연결한 계좌를 이 비중으로 리밸런싱해요.",
  portfolios_detail_accounts_link_action: "계좌 연결·해제",
  portfolios_detail_accounts_link_description: "체크한 계좌를 이 포트폴리오의 비중으로 리밸런싱해요.",
  portfolios_detail_accounts_link_title: "계좌 연결",
  portfolios_detail_accounts_linked_elsewhere: "{portfolio}에 연결됨",
  portfolios_detail_accounts_need_account: "투자 계좌를 먼저 추가한 뒤 연결할 수 있습니다.",
  portfolios_detail_accounts_other_portfolio: "다른 포트폴리오",
  portfolios_detail_accounts_unnamed: "이름 없는 계좌",
  portfolios_detail_accounts_value_line: "{type} · {value}",
  portfolios_detail_no_linked_account_hint: "연결된 계좌가 없어요. 계좌 탭에서 연결하세요.",
  portfolios_detail_not_found_title: "포트폴리오를 찾을 수 없어요",
  portfolios_detail_plant_action_harvest: "수확하기",
  portfolios_detail_plant_action_plant_seed: "씨앗 심기",
  portfolios_detail_plant_action_set_fruit_goal: "열매 목표 정하기",
  portfolios_detail_plant_action_set_goal: "목표 정하기",
  portfolios_detail_plant_goal_bar_label: "식물 목표 도달",
  portfolios_detail_plant_remaining: "{target} {amount} 남았어요",
  portfolios_detail_plant_remaining_under_unit: "1만원 미만",
  portfolios_detail_plant_ripe: "열매가 열렸어요",
  portfolios_detail_plant_to_goal: "목표까지",
  portfolios_detail_plant_to_next_stage: "다음 단계 {amount}까지",
  portfolios_detail_rule_absolute_short: "비중 ±{threshold}%p",
  portfolios_detail_rule_all_within: "모든 계좌가 기준에 맞아요.",
  portfolios_detail_rule_example_prefix: "비중 {target} →",
  portfolios_detail_rule_go_rebalance: "리밸런싱 하러 가기",
  portfolios_detail_rule_relative_short: "비중의 ±{threshold}%",
  portfolios_detail_rule_some_outside: "기준을 벗어난 계좌가 있어요.",
  portfolios_detail_rule_title: "리밸런싱 기준",
  portfolios_detail_stocks_add: "종목 추가",
  portfolios_detail_stocks_edit_label: "{name} 비중 수정",
  portfolios_detail_stocks_empty: "아직 추가된 종목이 없습니다.",
  portfolios_detail_stocks_import: "가져오기",
  portfolios_detail_stocks_now: "{target} · 지금 {percent}% ·",
  portfolios_detail_stocks_outside: "포트폴리오 밖",
  portfolios_detail_stocks_sort_drift_desc: "기준에서 먼 순",
  portfolios_detail_stocks_sort_name_asc: "이름 오름차순",
  portfolios_detail_stocks_sort_name_desc: "이름 내림차순",
  portfolios_detail_stocks_sort_title: "종목 정렬",
  portfolios_detail_stocks_sort_value_asc: "평가액 낮은 순",
  portfolios_detail_stocks_sort_value_desc: "평가액 높은 순",
  portfolios_detail_stocks_stock: "종목",
  portfolios_detail_stocks_summary: "{count}종목 ·",
  portfolios_detail_stocks_target: "비중 {percent}%",
  portfolios_detail_stocks_total: "비중 합계 {percent}%",
  portfolios_detail_stocks_unselected: "(종목 미선택)",
  portfolios_detail_tab_accounts: "계좌 {count}",
  portfolios_detail_tab_goals: "목표 {count}",
  portfolios_detail_tab_progress: "진행 상황",
  portfolios_detail_tab_stocks: "종목 {count}",
  portfolios_goal_amount: "목표 금액",
  portfolios_goal_not_found_title: "목표를 찾을 수 없어요",
  portfolios_goal_period_in_progress: "진행 중",
  portfolios_goal_period_ripe: "수확할 수 있어요",
  portfolios_goal_records: "달성 기록",
  portfolios_goal_records_empty: "아직 이룬 단계가 없어요",
  portfolios_goal_screen_title: "목표",
  portfolios_goal_step_flower: "꽃",
  portfolios_goal_step_fruit: "열매",
  portfolios_goal_wish: "이루면 하고 싶은 일",
  portfolios_goal_wish_empty: "아직 적지 않았어요",
  portfolios_goal_wish_none: "적지 않았어요",
  portfolios_goal_wish_past: "이루면 하고 싶었던 일",
  portfolios_goals_empty: "아직 정한 목표가 없어요",
  push_drift_body: "{days, plural, =0 {포트폴리오가 기준을 벗어났어요.} other {포트폴리오가 기준을 벗어난 지 #일째예요.}} {worst, select, cash {가장 많이 벗어난 것} other {가장 많이 벗어난 종목}}: {detail}",
  push_drift_worst_cash: "예수금 비중 {actual}% (목표 0%)",
  push_drift_worst_stock: "{name} 목표보다 {amount}{unit} {direction, select, under {적어요} other {많아요}} (기준 ±{threshold}{unit})",
  push_goal_body: "평가금액이 목표 {amount}에 닿았어요. 정원에서 확인해 보세요.",
  push_goal_last_body: "평가금액이 마지막 목표 {amount}에 닿았어요. 정원에서 확인해 보세요.",
  push_goal_many_body: "{labels} · 정원에서 확인해 보세요.",
  push_goal_many_title: "목표에 닿은 식물이 {count}개 있어요",
  push_rebalancing_body: "리밸런싱을 시작한 지 {days}일이 지났고 할 일이 {remaining}개 남았어요.",
  push_summary_drift: "{days, plural, =0 {{label} 기준 벗어남} other {{label} 기준 벗어남 #일째}}",
  push_summary_goal: "{label} 목표 도달",
  push_summary_rebalancing: "{label} 할 일 {remaining}개",
  push_summary_title: "확인할 것이 {count}개 있어요",
  push_unnamed_portfolio: "이름 없는 포트폴리오",
  rebalancing_no_portfolio_description: "포트폴리오의 계좌 탭에서 이 계좌를 연결하면 목표 비중대로 리밸런싱할 수 있어요.",
  rebalancing_plan_section_count: "{count}건",
  rebalancing_plan_section_total: "총 {total}원",
  rebalancing_start_agree_all: "모두 동의",
  rebalancing_start_agree_fees: "수수료·세금 때문에 실제 거래 가능 금액이 달라질 수 있어요.",
  rebalancing_start_agree_no_real_trades: "실제로 주식을 거래하지 않아요. 매매는 증권사에서 직접 해요.",
  rebalancing_start_agree_not_advice: "사전에 입력한 기준으로 계산한 결과예요. 특정 종목, 매매 추천이 아니에요.",
  rebalancing_start_agreements_label: "시작 전 동의",
  rebalancing_start_confirm: "시작",
  rebalancing_start_description: "아래 내용을 확인하고 동의해 주세요.",
  rebalancing_start_title: "리밸런싱을 시작할까요?",
  rebalancing_status_outside: "기준 벗어남",
  rebalancing_status_unknown: "판단 불가",
  rebalancing_status_within: "기준 안",
  rebalancing_task_amount: "{amount}원",
  rebalancing_task_buy: "사기",
  rebalancing_task_ended_filled: "끝남",
  rebalancing_task_ended_ordered: "거래 안 됨",
  rebalancing_task_ended_pending: "안 함",
  rebalancing_task_partially_filled: "{filled}주 거래됨 · 남은 {remaining}주",
  rebalancing_task_planned_quantity: "계산 {quantity}주",
  rebalancing_task_price_per_share: "주당 {price}원",
  rebalancing_task_quantity: "{quantity}주",
  rebalancing_task_sell: "팔기",
  rebalancing_task_status_filled: "끝남",
  rebalancing_task_status_ordered: "주문함",
  rebalancing_task_status_partial: "일부 거래됨",
  rebalancing_task_total: "총 {total}원",
  rebalancing_task_total_and_planned: "총 {total}원 · 계산 {quantity}주",
  rebalancing_task_unnamed: "(미선택)",
  settings_backup_check_failed: "파일을 확인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.",
  settings_backup_confirm_description: "파일에 담긴 항목은 지금 데이터를 덮어써요. 필요하면 먼저 내보내기로 백업해 두세요.",
  settings_backup_confirm_title: "데이터를 가져올까요?",
  settings_backup_device_save_failed: "이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.",
  settings_backup_export_detail: "계좌 {accounts} · 포트폴리오 {portfolios} · 리밸런싱 {rebalancings}개를 JSON 파일로 저장해요",
  settings_backup_export_title: "데이터 내보내기",
  settings_backup_import_detail: "내보낸 JSON 파일의 항목으로 지금 데이터를 바꿔요",
  settings_backup_import_title: "데이터 가져오기",
  settings_backup_load_failed_title: "불러오지 못했어요",
  settings_backup_not_backup_file: "씨드북에서 내보낸 데이터 파일이 아니에요.",
  settings_backup_overwrite: "덮어쓰기",
  settings_backup_read_failed: "파일을 읽지 못했어요. 내보낸 JSON 파일인지 확인해 주세요.",
  settings_backup_restored_description: "확인을 누르면 화면을 새로 불러와요.",
  settings_backup_restored_title: "데이터를 불러왔어요",
  settings_backup_save_failed: "데이터를 저장하지 못했어요. 다시 시도해 주세요.",
  settings_backup_too_new: "더 새 버전의 앱에서 내보낸 파일이에요. 앱을 업데이트한 뒤 불러오세요.",
  settings_delete_agree: "안내 내용을 확인했어요",
  settings_delete_notice_plants: "키운 식물과 프로필(아바타·닉네임)도 함께 지워져요",
  settings_delete_notice_records: "계좌·포트폴리오·리밸런싱 기록과 설정이 서버와 이 기기에서 모두 지워지고 되돌릴 수 없어요",
  settings_delete_notice_rejoin: "같은 로그인 수단으로 다시 가입하면 새 계정으로 시작해요",
  settings_delete_title: "{name}님, 탈퇴하기 전에 확인해 주세요",
  settings_drift_by_portfolio_section: "포트폴리오별",
  settings_drift_intro: "기준을 벗어난 날 장이 끝나면 알려요.",
  settings_drift_portfolio_detail: "{rule} 넘게 벗어나면",
  settings_drift_repeat_section: "알림 반복",
  settings_login_intro: "여러 로그인 수단을 연결해 두면 어느 쪽으로 로그인해도 같은 계정이에요. 연결하지 않은 수단으로 로그인하면 새 계정이 만들어지고 데이터가 따로 저장돼요.",
  settings_login_link: "연결",
  settings_login_link_label: "{provider} 연결",
  settings_login_linked: "연결됨",
  settings_login_linked_only_method: "연결됨 · 하나뿐인 로그인 수단은 해제할 수 없어요",
  settings_login_load_failed: "로그인 수단을 불러오지 못했어요.",
  settings_login_loading: "로그인 수단을 불러오는 중",
  settings_login_methods_already_linked: "{provider, select, kakao {이미 다른 계정에 연결된 카카오 계정이에요.} other {이미 다른 계정에 연결된 Apple 계정이에요.}} 그 계정으로 로그인하면 그 계정의 데이터를 볼 수 있어요.",
  settings_login_methods_link_cancelled: "연결을 취소했어요.",
  settings_login_methods_link_failed: "{provider, select, kakao {카카오 계정을 연결하지 못했어요.} other {Apple 계정을 연결하지 못했어요.}} 잠시 뒤 다시 시도해 주세요.",
  settings_login_methods_linked: "{provider, select, kakao {카카오 계정을 연결했어요. 이제 카카오로도 로그인할 수 있어요.} other {Apple 계정을 연결했어요. 이제 Apple로도 로그인할 수 있어요.}}",
  settings_login_methods_unlink_failed: "해제하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
  settings_login_methods_unlink_last: "마지막 로그인 수단은 해제할 수 없어요.",
  settings_login_methods_unlink_not_fresh: "보안을 위해 로그인한 지 하루가 지나면 해제 전에 다시 로그인해야 해요.",
  settings_login_not_linked: "연결 안 됨",
  settings_login_reauth_title: "다시 로그인이 필요해요",
  settings_login_sign_in_again: "다시 로그인",
  settings_login_unlink: "해제",
  settings_login_unlink_confirm: "해제하기",
  settings_login_unlink_confirm_description: "해제하면 {provider}로 이 계정에 로그인할 수 없어요. 연결해 둔 다른 수단으로 로그인해 주세요.",
  settings_login_unlink_confirm_title: "{provider} 연결을 해제할까요?",
  settings_login_unlink_failed_title: "해제하지 못했어요",
  settings_login_unlink_label: "{provider} 연결 해제",
  settings_login_unlinked: "{provider} 연결을 해제했어요.",
  settings_menu_backup_detail: "내보내기, 가져오기",
  settings_menu_backup_title: "백업",
  settings_menu_delete_account: "탈퇴하기",
  settings_menu_install_detail: "앱처럼 전체 화면으로 바로 열 수 있어요",
  settings_menu_install_ios_detail: "Safari 하단 공유 버튼 → '홈 화면에 추가'를 눌러주세요",
  settings_menu_install_title: "홈 화면에 앱 설치",
  settings_menu_legal_changes: "{date}부터 바뀌어요",
  settings_menu_login_methods_detail: "다른 로그인 수단을 같은 계정에 연결해요",
  settings_menu_login_methods_title: "로그인 수단",
  settings_menu_notifications_detail: "목표 도달, 기준 벗어남, 리밸런싱",
  settings_menu_notifications_local_detail: "클라우드에 저장할 때 받을 수 있어요",
  settings_menu_notifications_title: "알림",
  settings_menu_profile_edit: "아바타·닉네임 바꾸기",
  settings_menu_section_account: "계정",
  settings_menu_section_app: "앱",
  settings_menu_section_data: "데이터",
  settings_menu_section_info: "정보",
  settings_menu_sign_out: "로그아웃",
  settings_menu_storage_title: "저장 위치",
  settings_notifications_app_only: "알림은 씨드북 앱에서 받을 수 있어요.",
  settings_notifications_blocked: "알림이 꺼져 있어요. 휴대폰 설정 → 씨드북 → 알림에서 허용해 주세요.",
  settings_notifications_blocked_in_app: "휴대폰에서 씨드북 알림이 꺼져 있어요. 켜야 아래 알림을 받을 수 있어요.",
  settings_notifications_change_storage: "저장 위치 바꾸기",
  settings_notifications_drift_detail: "기준을 벗어난 날 장이 끝나면 알려요",
  settings_notifications_drift_portfolio_count: "포트폴리오 {total}개 중 {notified}개",
  settings_notifications_drift_rule_title: "알림 기준",
  settings_notifications_drift_section: "포트폴리오",
  settings_notifications_drift_title: "기준을 벗어났을 때",
  settings_notifications_enable_detail: "허용하면 아래에서 고른 알림을 받아요",
  settings_notifications_enable_title: "알림 켜기",
  settings_notifications_footer: "평일 장 마감 뒤 종가로 계산해서 알려요. 하루에 한 번만, 여러 개면 묶어서 보내요. 밤 {quietStart}시부터 아침 {quietEnd}시까지는 보내지 않아요. 알림 설정은 이 계정의 모든 기기에 적용돼요.",
  settings_notifications_goal_detail: "평가금액이 다음 목표에 닿으면 알려요",
  settings_notifications_goal_section: "목표",
  settings_notifications_goal_title: "목표에 닿았을 때",
  settings_notifications_local_notice: "알림은 클라우드에 저장할 때 받을 수 있어요. 서버가 장 마감 뒤 종가로 계산해서 알려 드려요.",
  settings_notifications_open_phone_settings: "휴대폰 설정 열기",
  settings_notifications_rebalancing_detail: "시작하고 {days}일이 지나도 남아 있으면 알려요",
  settings_notifications_rebalancing_section: "리밸런싱",
  settings_notifications_rebalancing_title: "할 일이 남았을 때",
  settings_notifications_title: "알림 설정",
  settings_profile_nickname_banned: "쓸 수 없는 단어가 들어 있어요",
  settings_profile_nickname_empty: "닉네임을 입력해 주세요",
  settings_profile_nickname_too_long: "닉네임은 {max}자까지 쓸 수 있어요",
  settings_profile_nickname_too_short: "닉네임은 {min}자 이상이어야 해요",
  settings_profile_title: "프로필",
  settings_storage_cloud_detail: "같은 계정이면 어느 기기에서든 같은 데이터를 봐요",
  settings_storage_cloud_title: "클라우드에 저장",
  settings_storage_error_check_failed: "서버 데이터를 확인하지 못했어요",
  settings_storage_error_pending_changes: "아직 서버에 보내지 못한 변경이 있어요. 연결을 확인하고 다시 시도해 주세요",
  settings_storage_error_pull_failed: "서버 데이터를 받지 못했어요",
  settings_storage_error_push_failed: "서버에 올리지 못했어요",
  settings_storage_last_sync: "마지막 동기화: {time}",
  settings_storage_last_sync_none: "마지막 동기화: 아직 없어요",
  settings_storage_local_detail: "이 기기에만 두고 다른 기기와 맞추지 않아요",
  settings_storage_local_title: "이 기기에만 저장",
  settings_storage_moving_to_cloud: "클라우드로 옮기는 중",
  settings_storage_moving_to_local: "이 기기로 옮기는 중",
  settings_storage_separate_notice: "{notice}. 클라우드에 저장하면 어디서든 같은 데이터를 볼 수 있어요.",
  settings_storage_switch_failed_title: "저장 위치를 바꾸지 못했어요",
  settings_storage_to_cloud_confirm: "클라우드로 바꾸기",
  settings_storage_to_cloud_description: "이 기기의 데이터를 클라우드에 올려요. 클라우드에 있던 데이터와 합쳐지고 지워지는 항목은 없어요. 같은 항목은 이 기기의 내용으로 맞춰요.",
  settings_storage_to_cloud_title: "클라우드 저장으로 바꿀까요?",
  settings_storage_to_local_confirm: "이 기기로 바꾸기",
  settings_storage_to_local_description: "클라우드 데이터를 이 기기로 받아요. 이 기기의 데이터와 합쳐지고 지워지는 항목은 없어요. 같은 항목은 이 기기의 내용을 유지해요.",
  settings_storage_to_local_title: "이 기기에만 저장할까요?",
  settings_tab_label: "내 정보",
  settings_theme_dark: "어둡게",
  settings_theme_light: "밝게",
  settings_theme_system: "기기 설정에 맞추기",
  settings_theme_system_detail: "기기가 어두운 모드면 어둡게 보여요",
  settings_theme_title: "화면 모드",
  settings_version_beta: "베타 업데이트 받는 중",
  settings_version_build: "빌드 {build}",
  settings_version_title: "버전 {version}",
});

/** 문구 — `m.<키>(매개변수)`. 지금 언어의 지금 문구(서버) → 사본 순으로 찾는다. */
export const m = {
  /** 해외 투자 계좌 */
  accounts_kind_foreign: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_foreign", inputs, options),
  /** 일반 투자 계좌 */
  accounts_kind_general: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_general", inputs, options),
  /** IRP 계좌 */
  accounts_kind_irp: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_irp", inputs, options),
  /** ISA 계좌 */
  accounts_kind_isa: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_isa", inputs, options),
  /** 기타 계좌 */
  accounts_kind_other: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_other", inputs, options),
  /** 연금저축 계좌 */
  accounts_kind_pension: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_pension", inputs, options),
  /** {kind} {n} */
  accounts_new_default_name: (inputs: { kind: CopyValue; n: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_new_default_name", inputs, options),
  /** {count}건 */
  accounts_records_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_count", inputs, options),
  /** 아직 기록이 없어요. */
  accounts_records_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_empty", inputs, options),
  /** 접기 */
  accounts_records_fold: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_fold", inputs, options),
  /** 기록을 불러오지 못했어요. */
  accounts_records_load_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_load_failed", inputs, options),
  /** 기록 {count}건 더 보기 */
  accounts_records_more: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_more", inputs, options),
  /** 평일 장 마감 뒤 그날 종가로 하루에 한 번 기록돼요. */
  accounts_records_note: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_note", inputs, options),
  /** 생체 인증 로그인을 켭니다 */
  common_biometric_enroll_reason: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_enroll_reason", inputs, options),
  /** 생체 인증 로그인 켜기 */
  common_biometric_enroll_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_enroll_title", inputs, options),
  /** 앱 잠금과 로그인을 켭니다 */
  common_biometric_protection_reason: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_protection_reason", inputs, options),
  /** 씨드북에 로그인합니다 */
  common_biometric_sign_in_reason: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_sign_in_reason", inputs, options),
  /** 씨드북 로그인 */
  common_biometric_sign_in_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_sign_in_title", inputs, options),
  /** 씨드북 잠금 해제 */
  common_biometric_unlock_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_unlock_title", inputs, options),
  /** 취소 */
  common_cancel: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_cancel", inputs, options),
  /** 닫기 */
  common_close: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_close", inputs, options),
  /** 확인 */
  common_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_confirm", inputs, options),
  /** 돌아가기 */
  common_go_back: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_go_back", inputs, options),
  /** 최근에 {provider, select, kakao {카카오로} other {Apple로}} 로그인했어요 */
  common_login_last_method: (inputs: { provider: string }, options?: CopyOptions): string =>
    copyText("common_login_last_method", inputs, options),
  /** 삭제되었거나 잘못된 링크일 수 있습니다. */
  common_not_found_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_not_found_description", inputs, options),
  /** 다시 시도 */
  common_retry: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_retry", inputs, options),
  /** 0원 */
  common_zero_won: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_zero_won", inputs, options),
  /** 연결을 해제한 로그인 수단이에요. 계정에 연결해 둔 다른 수단으로 로그인해 주세요. */
  error_login_account_not_linked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_login_account_not_linked", inputs, options),
  /** 로그인을 취소했어요. */
  error_login_cancelled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_login_cancelled", inputs, options),
  /** 이메일을 받지 못해 로그인할 수 없어요. 다시 로그인할 때 이메일 제공에 동의해 주세요. */
  error_login_email_not_found: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_login_email_not_found", inputs, options),
  /** 로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요. */
  error_login_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_login_failed", inputs, options),
  /** 로그인 시간이 지났거나 요청이 끊겼어요. 처음부터 다시 시도해 주세요. */
  error_login_start_over: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_login_start_over", inputs, options),
  /** 업데이트하기 */
  error_update_required_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_update_required_action", inputs, options),
  /** 이 버전은 더 이상 쓸 수 없어요. 스토어에서 최신 버전으로 업데이트해 주세요. 기기에 저장한 데이터는 그대로 남아 있어요. */
  error_update_required_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_update_required_description", inputs, options),
  /** 업데이트가 필요해요 */
  error_update_required_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_update_required_title", inputs, options),
  /** 매일 */
  notify_repeat_daily: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_repeat_daily", inputs, options),
  /** {days}일마다 */
  notify_repeat_every_days: (inputs: { days: CopyValue }, options?: CopyOptions): string =>
    copyText("notify_repeat_every_days", inputs, options),
  /** 반복 안 함 */
  notify_repeat_once: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_repeat_once", inputs, options),
  /** 연결된 계좌가 없어요. 연결한 계좌를 이 비중으로 리밸런싱해요. */
  portfolios_detail_accounts_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_empty", inputs, options),
  /** 계좌 연결·해제 */
  portfolios_detail_accounts_link_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_link_action", inputs, options),
  /** 체크한 계좌를 이 포트폴리오의 비중으로 리밸런싱해요. */
  portfolios_detail_accounts_link_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_link_description", inputs, options),
  /** 계좌 연결 */
  portfolios_detail_accounts_link_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_link_title", inputs, options),
  /** {portfolio}에 연결됨 */
  portfolios_detail_accounts_linked_elsewhere: (inputs: { portfolio: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_linked_elsewhere", inputs, options),
  /** 투자 계좌를 먼저 추가한 뒤 연결할 수 있습니다. */
  portfolios_detail_accounts_need_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_need_account", inputs, options),
  /** 다른 포트폴리오 */
  portfolios_detail_accounts_other_portfolio: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_other_portfolio", inputs, options),
  /** 이름 없는 계좌 */
  portfolios_detail_accounts_unnamed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_unnamed", inputs, options),
  /** {type} · {value} */
  portfolios_detail_accounts_value_line: (inputs: { type: CopyValue; value: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_accounts_value_line", inputs, options),
  /** 연결된 계좌가 없어요. 계좌 탭에서 연결하세요. */
  portfolios_detail_no_linked_account_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_no_linked_account_hint", inputs, options),
  /** 포트폴리오를 찾을 수 없어요 */
  portfolios_detail_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_not_found_title", inputs, options),
  /** 수확하기 */
  portfolios_detail_plant_action_harvest: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_action_harvest", inputs, options),
  /** 씨앗 심기 */
  portfolios_detail_plant_action_plant_seed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_action_plant_seed", inputs, options),
  /** 열매 목표 정하기 */
  portfolios_detail_plant_action_set_fruit_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_action_set_fruit_goal", inputs, options),
  /** 목표 정하기 */
  portfolios_detail_plant_action_set_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_action_set_goal", inputs, options),
  /** 식물 목표 도달 */
  portfolios_detail_plant_goal_bar_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_goal_bar_label", inputs, options),
  /** {target} {amount} 남았어요 */
  portfolios_detail_plant_remaining: (inputs: { target: CopyValue; amount: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_remaining", inputs, options),
  /** 1만원 미만 */
  portfolios_detail_plant_remaining_under_unit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_remaining_under_unit", inputs, options),
  /** 열매가 열렸어요 */
  portfolios_detail_plant_ripe: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_ripe", inputs, options),
  /** 목표까지 */
  portfolios_detail_plant_to_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_to_goal", inputs, options),
  /** 다음 단계 {amount}까지 */
  portfolios_detail_plant_to_next_stage: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_to_next_stage", inputs, options),
  /** 비중 ±{threshold}%p */
  portfolios_detail_rule_absolute_short: (inputs: { threshold: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_absolute_short", inputs, options),
  /** 모든 계좌가 기준에 맞아요. */
  portfolios_detail_rule_all_within: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_all_within", inputs, options),
  /** 비중 {target} → */
  portfolios_detail_rule_example_prefix: (inputs: { target: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_example_prefix", inputs, options),
  /** 리밸런싱 하러 가기 */
  portfolios_detail_rule_go_rebalance: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_go_rebalance", inputs, options),
  /** 비중의 ±{threshold}% */
  portfolios_detail_rule_relative_short: (inputs: { threshold: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_relative_short", inputs, options),
  /** 기준을 벗어난 계좌가 있어요. */
  portfolios_detail_rule_some_outside: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_some_outside", inputs, options),
  /** 리밸런싱 기준 */
  portfolios_detail_rule_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_title", inputs, options),
  /** 종목 추가 */
  portfolios_detail_stocks_add: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_add", inputs, options),
  /** {name} 비중 수정 */
  portfolios_detail_stocks_edit_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_edit_label", inputs, options),
  /** 아직 추가된 종목이 없습니다. */
  portfolios_detail_stocks_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_empty", inputs, options),
  /** 가져오기 */
  portfolios_detail_stocks_import: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_import", inputs, options),
  /** {target} · 지금 {percent}% · */
  portfolios_detail_stocks_now: (inputs: { target: CopyValue; percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_now", inputs, options),
  /** 포트폴리오 밖 */
  portfolios_detail_stocks_outside: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_outside", inputs, options),
  /** 기준에서 먼 순 */
  portfolios_detail_stocks_sort_drift_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_sort_drift_desc", inputs, options),
  /** 이름 오름차순 */
  portfolios_detail_stocks_sort_name_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_sort_name_asc", inputs, options),
  /** 이름 내림차순 */
  portfolios_detail_stocks_sort_name_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_sort_name_desc", inputs, options),
  /** 종목 정렬 */
  portfolios_detail_stocks_sort_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_sort_title", inputs, options),
  /** 평가액 낮은 순 */
  portfolios_detail_stocks_sort_value_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_sort_value_asc", inputs, options),
  /** 평가액 높은 순 */
  portfolios_detail_stocks_sort_value_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_sort_value_desc", inputs, options),
  /** 종목 */
  portfolios_detail_stocks_stock: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_stock", inputs, options),
  /** {count}종목 · */
  portfolios_detail_stocks_summary: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_summary", inputs, options),
  /** 비중 {percent}% */
  portfolios_detail_stocks_target: (inputs: { percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_target", inputs, options),
  /** 비중 합계 {percent}% */
  portfolios_detail_stocks_total: (inputs: { percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_total", inputs, options),
  /** (종목 미선택) */
  portfolios_detail_stocks_unselected: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stocks_unselected", inputs, options),
  /** 계좌 {count} */
  portfolios_detail_tab_accounts: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_accounts", inputs, options),
  /** 목표 {count} */
  portfolios_detail_tab_goals: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_goals", inputs, options),
  /** 진행 상황 */
  portfolios_detail_tab_progress: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_progress", inputs, options),
  /** 종목 {count} */
  portfolios_detail_tab_stocks: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_stocks", inputs, options),
  /** 목표 금액 */
  portfolios_goal_amount: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_amount", inputs, options),
  /** 목표를 찾을 수 없어요 */
  portfolios_goal_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_not_found_title", inputs, options),
  /** 진행 중 */
  portfolios_goal_period_in_progress: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_period_in_progress", inputs, options),
  /** 수확할 수 있어요 */
  portfolios_goal_period_ripe: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_period_ripe", inputs, options),
  /** 달성 기록 */
  portfolios_goal_records: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_records", inputs, options),
  /** 아직 이룬 단계가 없어요 */
  portfolios_goal_records_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_records_empty", inputs, options),
  /** 목표 */
  portfolios_goal_screen_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_screen_title", inputs, options),
  /** 꽃 */
  portfolios_goal_step_flower: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_step_flower", inputs, options),
  /** 열매 */
  portfolios_goal_step_fruit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_step_fruit", inputs, options),
  /** 이루면 하고 싶은 일 */
  portfolios_goal_wish: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_wish", inputs, options),
  /** 아직 적지 않았어요 */
  portfolios_goal_wish_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_wish_empty", inputs, options),
  /** 적지 않았어요 */
  portfolios_goal_wish_none: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_wish_none", inputs, options),
  /** 이루면 하고 싶었던 일 */
  portfolios_goal_wish_past: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_wish_past", inputs, options),
  /** 아직 정한 목표가 없어요 */
  portfolios_goals_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goals_empty", inputs, options),
  /** {days, plural, =0 {포트폴리오가 기준을 벗어났어요.} other {포트폴리오가 기준을 벗어난 지 #일째예요.}} {worst, select, cash {가장 많이 벗어난 것} other {가장 많이 벗어난 종목}}: {detail} */
  push_drift_body: (inputs: { days: number; worst: string; detail: CopyValue }, options?: CopyOptions): string =>
    copyText("push_drift_body", inputs, options),
  /** 예수금 비중 {actual}% (목표 0%) */
  push_drift_worst_cash: (inputs: { actual: CopyValue }, options?: CopyOptions): string =>
    copyText("push_drift_worst_cash", inputs, options),
  /** {name} 목표보다 {amount}{unit} {direction, select, under {적어요} other {많아요}} (기준 ±{threshold}{unit}) */
  push_drift_worst_stock: (inputs: { name: CopyValue; amount: CopyValue; unit: CopyValue; direction: string; threshold: CopyValue }, options?: CopyOptions): string =>
    copyText("push_drift_worst_stock", inputs, options),
  /** 평가금액이 목표 {amount}에 닿았어요. 정원에서 확인해 보세요. */
  push_goal_body: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("push_goal_body", inputs, options),
  /** 평가금액이 마지막 목표 {amount}에 닿았어요. 정원에서 확인해 보세요. */
  push_goal_last_body: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("push_goal_last_body", inputs, options),
  /** {labels} · 정원에서 확인해 보세요. */
  push_goal_many_body: (inputs: { labels: CopyValue }, options?: CopyOptions): string =>
    copyText("push_goal_many_body", inputs, options),
  /** 목표에 닿은 식물이 {count}개 있어요 */
  push_goal_many_title: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("push_goal_many_title", inputs, options),
  /** 리밸런싱을 시작한 지 {days}일이 지났고 할 일이 {remaining}개 남았어요. */
  push_rebalancing_body: (inputs: { days: CopyValue; remaining: CopyValue }, options?: CopyOptions): string =>
    copyText("push_rebalancing_body", inputs, options),
  /** {days, plural, =0 {{label} 기준 벗어남} other {{label} 기준 벗어남 #일째}} */
  push_summary_drift: (inputs: { days: number; label: CopyValue }, options?: CopyOptions): string =>
    copyText("push_summary_drift", inputs, options),
  /** {label} 목표 도달 */
  push_summary_goal: (inputs: { label: CopyValue }, options?: CopyOptions): string =>
    copyText("push_summary_goal", inputs, options),
  /** {label} 할 일 {remaining}개 */
  push_summary_rebalancing: (inputs: { label: CopyValue; remaining: CopyValue }, options?: CopyOptions): string =>
    copyText("push_summary_rebalancing", inputs, options),
  /** 확인할 것이 {count}개 있어요 */
  push_summary_title: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("push_summary_title", inputs, options),
  /** 이름 없는 포트폴리오 */
  push_unnamed_portfolio: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("push_unnamed_portfolio", inputs, options),
  /** 포트폴리오의 계좌 탭에서 이 계좌를 연결하면 목표 비중대로 리밸런싱할 수 있어요. */
  rebalancing_no_portfolio_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_no_portfolio_description", inputs, options),
  /** {count}건 */
  rebalancing_plan_section_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_plan_section_count", inputs, options),
  /** 총 {total}원 */
  rebalancing_plan_section_total: (inputs: { total: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_plan_section_total", inputs, options),
  /** 모두 동의 */
  rebalancing_start_agree_all: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_agree_all", inputs, options),
  /** 수수료·세금 때문에 실제 거래 가능 금액이 달라질 수 있어요. */
  rebalancing_start_agree_fees: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_agree_fees", inputs, options),
  /** 실제로 주식을 거래하지 않아요. 매매는 증권사에서 직접 해요. */
  rebalancing_start_agree_no_real_trades: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_agree_no_real_trades", inputs, options),
  /** 사전에 입력한 기준으로 계산한 결과예요. 특정 종목, 매매 추천이 아니에요. */
  rebalancing_start_agree_not_advice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_agree_not_advice", inputs, options),
  /** 시작 전 동의 */
  rebalancing_start_agreements_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_agreements_label", inputs, options),
  /** 시작 */
  rebalancing_start_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_confirm", inputs, options),
  /** 아래 내용을 확인하고 동의해 주세요. */
  rebalancing_start_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_description", inputs, options),
  /** 리밸런싱을 시작할까요? */
  rebalancing_start_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_start_title", inputs, options),
  /** 기준 벗어남 */
  rebalancing_status_outside: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_status_outside", inputs, options),
  /** 판단 불가 */
  rebalancing_status_unknown: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_status_unknown", inputs, options),
  /** 기준 안 */
  rebalancing_status_within: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_status_within", inputs, options),
  /** {amount}원 */
  rebalancing_task_amount: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_amount", inputs, options),
  /** 사기 */
  rebalancing_task_buy: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_buy", inputs, options),
  /** 끝남 */
  rebalancing_task_ended_filled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_ended_filled", inputs, options),
  /** 거래 안 됨 */
  rebalancing_task_ended_ordered: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_ended_ordered", inputs, options),
  /** 안 함 */
  rebalancing_task_ended_pending: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_ended_pending", inputs, options),
  /** {filled}주 거래됨 · 남은 {remaining}주 */
  rebalancing_task_partially_filled: (inputs: { filled: CopyValue; remaining: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_partially_filled", inputs, options),
  /** 계산 {quantity}주 */
  rebalancing_task_planned_quantity: (inputs: { quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_planned_quantity", inputs, options),
  /** 주당 {price}원 */
  rebalancing_task_price_per_share: (inputs: { price: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_price_per_share", inputs, options),
  /** {quantity}주 */
  rebalancing_task_quantity: (inputs: { quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_quantity", inputs, options),
  /** 팔기 */
  rebalancing_task_sell: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_sell", inputs, options),
  /** 끝남 */
  rebalancing_task_status_filled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_status_filled", inputs, options),
  /** 주문함 */
  rebalancing_task_status_ordered: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_status_ordered", inputs, options),
  /** 일부 거래됨 */
  rebalancing_task_status_partial: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_status_partial", inputs, options),
  /** 총 {total}원 */
  rebalancing_task_total: (inputs: { total: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_total", inputs, options),
  /** 총 {total}원 · 계산 {quantity}주 */
  rebalancing_task_total_and_planned: (inputs: { total: CopyValue; quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_total_and_planned", inputs, options),
  /** (미선택) */
  rebalancing_task_unnamed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_task_unnamed", inputs, options),
  /** 파일을 확인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요. */
  settings_backup_check_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_check_failed", inputs, options),
  /** 파일에 담긴 항목은 지금 데이터를 덮어써요. 필요하면 먼저 내보내기로 백업해 두세요. */
  settings_backup_confirm_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_confirm_description", inputs, options),
  /** 데이터를 가져올까요? */
  settings_backup_confirm_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_confirm_title", inputs, options),
  /** 이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요. */
  settings_backup_device_save_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_device_save_failed", inputs, options),
  /** 계좌 {accounts} · 포트폴리오 {portfolios} · 리밸런싱 {rebalancings}개를 JSON 파일로 저장해요 */
  settings_backup_export_detail: (inputs: { accounts: CopyValue; portfolios: CopyValue; rebalancings: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_backup_export_detail", inputs, options),
  /** 데이터 내보내기 */
  settings_backup_export_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_export_title", inputs, options),
  /** 내보낸 JSON 파일의 항목으로 지금 데이터를 바꿔요 */
  settings_backup_import_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_import_detail", inputs, options),
  /** 데이터 가져오기 */
  settings_backup_import_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_import_title", inputs, options),
  /** 불러오지 못했어요 */
  settings_backup_load_failed_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_load_failed_title", inputs, options),
  /** 씨드북에서 내보낸 데이터 파일이 아니에요. */
  settings_backup_not_backup_file: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_not_backup_file", inputs, options),
  /** 덮어쓰기 */
  settings_backup_overwrite: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_overwrite", inputs, options),
  /** 파일을 읽지 못했어요. 내보낸 JSON 파일인지 확인해 주세요. */
  settings_backup_read_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_read_failed", inputs, options),
  /** 확인을 누르면 화면을 새로 불러와요. */
  settings_backup_restored_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_restored_description", inputs, options),
  /** 데이터를 불러왔어요 */
  settings_backup_restored_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_restored_title", inputs, options),
  /** 데이터를 저장하지 못했어요. 다시 시도해 주세요. */
  settings_backup_save_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_save_failed", inputs, options),
  /** 더 새 버전의 앱에서 내보낸 파일이에요. 앱을 업데이트한 뒤 불러오세요. */
  settings_backup_too_new: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_too_new", inputs, options),
  /** 안내 내용을 확인했어요 */
  settings_delete_agree: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_agree", inputs, options),
  /** 키운 식물과 프로필(아바타·닉네임)도 함께 지워져요 */
  settings_delete_notice_plants: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_notice_plants", inputs, options),
  /** 계좌·포트폴리오·리밸런싱 기록과 설정이 서버와 이 기기에서 모두 지워지고 되돌릴 수 없어요 */
  settings_delete_notice_records: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_notice_records", inputs, options),
  /** 같은 로그인 수단으로 다시 가입하면 새 계정으로 시작해요 */
  settings_delete_notice_rejoin: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_notice_rejoin", inputs, options),
  /** {name}님, 탈퇴하기 전에 확인해 주세요 */
  settings_delete_title: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_delete_title", inputs, options),
  /** 포트폴리오별 */
  settings_drift_by_portfolio_section: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_drift_by_portfolio_section", inputs, options),
  /** 기준을 벗어난 날 장이 끝나면 알려요. */
  settings_drift_intro: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_drift_intro", inputs, options),
  /** {rule} 넘게 벗어나면 */
  settings_drift_portfolio_detail: (inputs: { rule: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_drift_portfolio_detail", inputs, options),
  /** 알림 반복 */
  settings_drift_repeat_section: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_drift_repeat_section", inputs, options),
  /** 여러 로그인 수단을 연결해 두면 어느 쪽으로 로그인해도 같은 계정이에요. 연결하지 않은 수단으로 로그인하면 새 계정이 만들어지고 데이터가 따로 저장돼요. */
  settings_login_intro: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_intro", inputs, options),
  /** 연결 */
  settings_login_link: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_link", inputs, options),
  /** {provider} 연결 */
  settings_login_link_label: (inputs: { provider: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_login_link_label", inputs, options),
  /** 연결됨 */
  settings_login_linked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_linked", inputs, options),
  /** 연결됨 · 하나뿐인 로그인 수단은 해제할 수 없어요 */
  settings_login_linked_only_method: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_linked_only_method", inputs, options),
  /** 로그인 수단을 불러오지 못했어요. */
  settings_login_load_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_load_failed", inputs, options),
  /** 로그인 수단을 불러오는 중 */
  settings_login_loading: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_loading", inputs, options),
  /** {provider, select, kakao {이미 다른 계정에 연결된 카카오 계정이에요.} other {이미 다른 계정에 연결된 Apple 계정이에요.}} 그 계정으로 로그인하면 그 계정의 데이터를 볼 수 있어요. */
  settings_login_methods_already_linked: (inputs: { provider: string }, options?: CopyOptions): string =>
    copyText("settings_login_methods_already_linked", inputs, options),
  /** 연결을 취소했어요. */
  settings_login_methods_link_cancelled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_methods_link_cancelled", inputs, options),
  /** {provider, select, kakao {카카오 계정을 연결하지 못했어요.} other {Apple 계정을 연결하지 못했어요.}} 잠시 뒤 다시 시도해 주세요. */
  settings_login_methods_link_failed: (inputs: { provider: string }, options?: CopyOptions): string =>
    copyText("settings_login_methods_link_failed", inputs, options),
  /** {provider, select, kakao {카카오 계정을 연결했어요. 이제 카카오로도 로그인할 수 있어요.} other {Apple 계정을 연결했어요. 이제 Apple로도 로그인할 수 있어요.}} */
  settings_login_methods_linked: (inputs: { provider: string }, options?: CopyOptions): string =>
    copyText("settings_login_methods_linked", inputs, options),
  /** 해제하지 못했어요. 잠시 뒤 다시 시도해 주세요. */
  settings_login_methods_unlink_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_methods_unlink_failed", inputs, options),
  /** 마지막 로그인 수단은 해제할 수 없어요. */
  settings_login_methods_unlink_last: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_methods_unlink_last", inputs, options),
  /** 보안을 위해 로그인한 지 하루가 지나면 해제 전에 다시 로그인해야 해요. */
  settings_login_methods_unlink_not_fresh: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_methods_unlink_not_fresh", inputs, options),
  /** 연결 안 됨 */
  settings_login_not_linked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_not_linked", inputs, options),
  /** 다시 로그인이 필요해요 */
  settings_login_reauth_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_reauth_title", inputs, options),
  /** 다시 로그인 */
  settings_login_sign_in_again: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_sign_in_again", inputs, options),
  /** 해제 */
  settings_login_unlink: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_unlink", inputs, options),
  /** 해제하기 */
  settings_login_unlink_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_unlink_confirm", inputs, options),
  /** 해제하면 {provider}로 이 계정에 로그인할 수 없어요. 연결해 둔 다른 수단으로 로그인해 주세요. */
  settings_login_unlink_confirm_description: (inputs: { provider: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_login_unlink_confirm_description", inputs, options),
  /** {provider} 연결을 해제할까요? */
  settings_login_unlink_confirm_title: (inputs: { provider: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_login_unlink_confirm_title", inputs, options),
  /** 해제하지 못했어요 */
  settings_login_unlink_failed_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_login_unlink_failed_title", inputs, options),
  /** {provider} 연결 해제 */
  settings_login_unlink_label: (inputs: { provider: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_login_unlink_label", inputs, options),
  /** {provider} 연결을 해제했어요. */
  settings_login_unlinked: (inputs: { provider: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_login_unlinked", inputs, options),
  /** 내보내기, 가져오기 */
  settings_menu_backup_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_backup_detail", inputs, options),
  /** 백업 */
  settings_menu_backup_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_backup_title", inputs, options),
  /** 탈퇴하기 */
  settings_menu_delete_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_delete_account", inputs, options),
  /** 앱처럼 전체 화면으로 바로 열 수 있어요 */
  settings_menu_install_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_install_detail", inputs, options),
  /** Safari 하단 공유 버튼 → '홈 화면에 추가'를 눌러주세요 */
  settings_menu_install_ios_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_install_ios_detail", inputs, options),
  /** 홈 화면에 앱 설치 */
  settings_menu_install_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_install_title", inputs, options),
  /** {date}부터 바뀌어요 */
  settings_menu_legal_changes: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_menu_legal_changes", inputs, options),
  /** 다른 로그인 수단을 같은 계정에 연결해요 */
  settings_menu_login_methods_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_login_methods_detail", inputs, options),
  /** 로그인 수단 */
  settings_menu_login_methods_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_login_methods_title", inputs, options),
  /** 목표 도달, 기준 벗어남, 리밸런싱 */
  settings_menu_notifications_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_notifications_detail", inputs, options),
  /** 클라우드에 저장할 때 받을 수 있어요 */
  settings_menu_notifications_local_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_notifications_local_detail", inputs, options),
  /** 알림 */
  settings_menu_notifications_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_notifications_title", inputs, options),
  /** 아바타·닉네임 바꾸기 */
  settings_menu_profile_edit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_profile_edit", inputs, options),
  /** 계정 */
  settings_menu_section_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_section_account", inputs, options),
  /** 앱 */
  settings_menu_section_app: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_section_app", inputs, options),
  /** 데이터 */
  settings_menu_section_data: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_section_data", inputs, options),
  /** 정보 */
  settings_menu_section_info: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_section_info", inputs, options),
  /** 로그아웃 */
  settings_menu_sign_out: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_sign_out", inputs, options),
  /** 저장 위치 */
  settings_menu_storage_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_menu_storage_title", inputs, options),
  /** 알림은 씨드북 앱에서 받을 수 있어요. */
  settings_notifications_app_only: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_app_only", inputs, options),
  /** 알림이 꺼져 있어요. 휴대폰 설정 → 씨드북 → 알림에서 허용해 주세요. */
  settings_notifications_blocked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_blocked", inputs, options),
  /** 휴대폰에서 씨드북 알림이 꺼져 있어요. 켜야 아래 알림을 받을 수 있어요. */
  settings_notifications_blocked_in_app: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_blocked_in_app", inputs, options),
  /** 저장 위치 바꾸기 */
  settings_notifications_change_storage: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_change_storage", inputs, options),
  /** 기준을 벗어난 날 장이 끝나면 알려요 */
  settings_notifications_drift_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_drift_detail", inputs, options),
  /** 포트폴리오 {total}개 중 {notified}개 */
  settings_notifications_drift_portfolio_count: (inputs: { total: CopyValue; notified: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_notifications_drift_portfolio_count", inputs, options),
  /** 알림 기준 */
  settings_notifications_drift_rule_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_drift_rule_title", inputs, options),
  /** 포트폴리오 */
  settings_notifications_drift_section: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_drift_section", inputs, options),
  /** 기준을 벗어났을 때 */
  settings_notifications_drift_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_drift_title", inputs, options),
  /** 허용하면 아래에서 고른 알림을 받아요 */
  settings_notifications_enable_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_enable_detail", inputs, options),
  /** 알림 켜기 */
  settings_notifications_enable_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_enable_title", inputs, options),
  /** 평일 장 마감 뒤 종가로 계산해서 알려요. 하루에 한 번만, 여러 개면 묶어서 보내요. 밤 {quietStart}시부터 아침 {quietEnd}시까지는 보내지 않아요. 알림 설정은 이 계정의 모든 기기에 적용돼요. */
  settings_notifications_footer: (inputs: { quietStart: CopyValue; quietEnd: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_notifications_footer", inputs, options),
  /** 평가금액이 다음 목표에 닿으면 알려요 */
  settings_notifications_goal_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_goal_detail", inputs, options),
  /** 목표 */
  settings_notifications_goal_section: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_goal_section", inputs, options),
  /** 목표에 닿았을 때 */
  settings_notifications_goal_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_goal_title", inputs, options),
  /** 알림은 클라우드에 저장할 때 받을 수 있어요. 서버가 장 마감 뒤 종가로 계산해서 알려 드려요. */
  settings_notifications_local_notice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_local_notice", inputs, options),
  /** 휴대폰 설정 열기 */
  settings_notifications_open_phone_settings: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_open_phone_settings", inputs, options),
  /** 시작하고 {days}일이 지나도 남아 있으면 알려요 */
  settings_notifications_rebalancing_detail: (inputs: { days: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_notifications_rebalancing_detail", inputs, options),
  /** 리밸런싱 */
  settings_notifications_rebalancing_section: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_rebalancing_section", inputs, options),
  /** 할 일이 남았을 때 */
  settings_notifications_rebalancing_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_rebalancing_title", inputs, options),
  /** 알림 설정 */
  settings_notifications_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_title", inputs, options),
  /** 쓸 수 없는 단어가 들어 있어요 */
  settings_profile_nickname_banned: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_profile_nickname_banned", inputs, options),
  /** 닉네임을 입력해 주세요 */
  settings_profile_nickname_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_profile_nickname_empty", inputs, options),
  /** 닉네임은 {max}자까지 쓸 수 있어요 */
  settings_profile_nickname_too_long: (inputs: { max: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_profile_nickname_too_long", inputs, options),
  /** 닉네임은 {min}자 이상이어야 해요 */
  settings_profile_nickname_too_short: (inputs: { min: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_profile_nickname_too_short", inputs, options),
  /** 프로필 */
  settings_profile_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_profile_title", inputs, options),
  /** 같은 계정이면 어느 기기에서든 같은 데이터를 봐요 */
  settings_storage_cloud_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_cloud_detail", inputs, options),
  /** 클라우드에 저장 */
  settings_storage_cloud_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_cloud_title", inputs, options),
  /** 서버 데이터를 확인하지 못했어요 */
  settings_storage_error_check_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_error_check_failed", inputs, options),
  /** 아직 서버에 보내지 못한 변경이 있어요. 연결을 확인하고 다시 시도해 주세요 */
  settings_storage_error_pending_changes: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_error_pending_changes", inputs, options),
  /** 서버 데이터를 받지 못했어요 */
  settings_storage_error_pull_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_error_pull_failed", inputs, options),
  /** 서버에 올리지 못했어요 */
  settings_storage_error_push_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_error_push_failed", inputs, options),
  /** 마지막 동기화: {time} */
  settings_storage_last_sync: (inputs: { time: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_storage_last_sync", inputs, options),
  /** 마지막 동기화: 아직 없어요 */
  settings_storage_last_sync_none: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_last_sync_none", inputs, options),
  /** 이 기기에만 두고 다른 기기와 맞추지 않아요 */
  settings_storage_local_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_local_detail", inputs, options),
  /** 이 기기에만 저장 */
  settings_storage_local_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_local_title", inputs, options),
  /** 클라우드로 옮기는 중 */
  settings_storage_moving_to_cloud: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_moving_to_cloud", inputs, options),
  /** 이 기기로 옮기는 중 */
  settings_storage_moving_to_local: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_moving_to_local", inputs, options),
  /** {notice}. 클라우드에 저장하면 어디서든 같은 데이터를 볼 수 있어요. */
  settings_storage_separate_notice: (inputs: { notice: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_storage_separate_notice", inputs, options),
  /** 저장 위치를 바꾸지 못했어요 */
  settings_storage_switch_failed_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_switch_failed_title", inputs, options),
  /** 클라우드로 바꾸기 */
  settings_storage_to_cloud_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_to_cloud_confirm", inputs, options),
  /** 이 기기의 데이터를 클라우드에 올려요. 클라우드에 있던 데이터와 합쳐지고 지워지는 항목은 없어요. 같은 항목은 이 기기의 내용으로 맞춰요. */
  settings_storage_to_cloud_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_to_cloud_description", inputs, options),
  /** 클라우드 저장으로 바꿀까요? */
  settings_storage_to_cloud_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_to_cloud_title", inputs, options),
  /** 이 기기로 바꾸기 */
  settings_storage_to_local_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_to_local_confirm", inputs, options),
  /** 클라우드 데이터를 이 기기로 받아요. 이 기기의 데이터와 합쳐지고 지워지는 항목은 없어요. 같은 항목은 이 기기의 내용을 유지해요. */
  settings_storage_to_local_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_to_local_description", inputs, options),
  /** 이 기기에만 저장할까요? */
  settings_storage_to_local_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_to_local_title", inputs, options),
  /** 내 정보 */
  settings_tab_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_tab_label", inputs, options),
  /** 어둡게 */
  settings_theme_dark: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_theme_dark", inputs, options),
  /** 밝게 */
  settings_theme_light: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_theme_light", inputs, options),
  /** 기기 설정에 맞추기 */
  settings_theme_system: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_theme_system", inputs, options),
  /** 기기가 어두운 모드면 어둡게 보여요 */
  settings_theme_system_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_theme_system_detail", inputs, options),
  /** 화면 모드 */
  settings_theme_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_theme_title", inputs, options),
  /** 베타 업데이트 받는 중 */
  settings_version_beta: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_version_beta", inputs, options),
  /** 빌드 {build} */
  settings_version_build: (inputs: { build: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_version_build", inputs, options),
  /** 버전 {version} */
  settings_version_title: (inputs: { version: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_version_title", inputs, options),
};

export type CopyKey = keyof typeof m;
