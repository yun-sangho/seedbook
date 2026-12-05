// 생성 파일 — 고치지 않는다. 원본은 packages/copy/messages/*.json,
// `pnpm --filter @seedbook/copy generate` 로 다시 만든다 (packages/copy/scripts/catalog.ts).

import { type CopyOptions, type CopyValue, copyText, registerBundledCopy } from "@seedbook/domain/copy-runtime";

registerBundledCopy("ko", {
  accounts_add_holding_portfolio_only: "연결된 포트폴리오의 종목만 더할 수 있어요.",
  accounts_add_holding_quantity_invalid: "수량을 올바르게 입력해주세요.",
  accounts_add_holding_quantity_label: "보유 수량",
  accounts_add_holding_quantity_title: "수량 입력",
  accounts_add_holding_quantity_unit: "주",
  accounts_add_holding_submit: "추가하기",
  accounts_add_holding_title: "종목 추가",
  accounts_detail_add_holding: "종목 추가",
  accounts_detail_cash_description: "예수금·CMA·MMF 등 바로 쓸 수 있는 현금을 합친 금액이에요.",
  accounts_detail_cash_label: "현금성 자산",
  accounts_detail_cash_merge_notice: "PC에서 나눠 둔 현금 항목 {count}개가 하나로 합쳐져요.",
  accounts_detail_edit: "수정",
  accounts_detail_edit_label: "계좌 수정",
  accounts_detail_holding_edit_label: "{name} 수량 수정",
  accounts_detail_holding_fallback_name: "종목",
  accounts_detail_holding_line: "{quantity}주 · {status}",
  accounts_detail_holding_no_price: "시세 없음",
  accounts_detail_holding_price: "주당 {price}원",
  accounts_detail_holding_unnamed: "(미지정)",
  accounts_detail_holding_unselected: "종목 미선택",
  accounts_detail_holdings_empty: "보유 종목이 없어요.",
  accounts_detail_holdings_locked: "{portfolio}에 연결된 계좌라 포트폴리오 종목만 더할 수 있고, 종목을 뺄 수는 없어요.",
  accounts_detail_holdings_sort_title: "보유 종목 정렬",
  accounts_detail_holdings_summary: "{count}종목 · {value}",
  accounts_detail_not_found_title: "계좌를 찾을 수 없어요",
  accounts_detail_portfolio_all_inside: "모두 기준 안이에요",
  accounts_detail_portfolio_create: "포트폴리오 만들기",
  accounts_detail_portfolio_link: "포트폴리오 연결하기",
  accounts_detail_portfolio_outside: "기준 벗어남 {count}개",
  accounts_detail_prices_loading: "시세 불러오는 중",
  accounts_detail_principal_description: "이 계좌에 지금까지 넣은 돈을 합친 금액이에요.",
  accounts_detail_principal_empty: "입력",
  accounts_detail_principal_hint: "투자원금을 넣으면 수익이 보여요",
  accounts_detail_principal_label: "투자원금",
  accounts_detail_principal_value: "{amount}원",
  accounts_detail_tab_holdings: "보유 종목",
  accounts_detail_tab_portfolio: "포트폴리오",
  accounts_detail_tab_records: "기록",
  accounts_detail_title_fallback: "계좌",
  accounts_detail_total_won: "{amount}원",
  accounts_edit_amount_negative: "모자란 금액이에요 (마이너스, 미수)",
  accounts_edit_delete: "삭제",
  accounts_edit_delete_confirm_description: "보유 종목, 현금, 기록이 모두 삭제됩니다.",
  accounts_edit_delete_confirm_title: "\"{name}\" 계좌를 삭제할까요?",
  accounts_edit_holding_delete_confirm_title: "\"{name}\" 종목을 삭제할까요?",
  accounts_edit_holding_fallback_name: "종목",
  accounts_edit_holding_no_price: "시세 정보 없음",
  accounts_edit_holding_price: "주당 {price}원",
  accounts_edit_holding_price_with_value: "주당 {price}원 · 평가 {value}",
  accounts_edit_holding_quantity_label: "보유 수량",
  accounts_edit_holding_quantity_unit: "주",
  accounts_edit_name_label: "계좌 이름",
  accounts_edit_name_placeholder: "계좌 이름",
  accounts_edit_save: "저장",
  accounts_edit_title: "계좌 수정",
  accounts_holdings_sort_name_asc: "이름 오름차순",
  accounts_holdings_sort_name_desc: "이름 내림차순",
  accounts_holdings_sort_price_asc: "주당가 낮은 순",
  accounts_holdings_sort_price_desc: "주당가 높은 순",
  accounts_holdings_sort_value_asc: "평가액 낮은 순",
  accounts_holdings_sort_value_desc: "평가액 높은 순",
  accounts_kind_kr_foreign: "해외 투자 계좌",
  accounts_kind_kr_general: "일반 투자 계좌",
  accounts_kind_kr_irp: "IRP 계좌",
  accounts_kind_kr_isa: "ISA 계좌",
  accounts_kind_kr_other: "기타 계좌",
  accounts_kind_kr_pension: "연금저축 계좌",
  accounts_list_add: "투자 계좌 추가",
  accounts_list_count: "{count}개 계좌",
  accounts_list_empty_description: "첫 투자 계좌를 추가하고 자산의 성장을 추적해보세요.",
  accounts_list_empty_title: "투자 계좌가 없어요",
  accounts_list_holdings_count: "{count}종목",
  accounts_list_holdings_empty: "보유 종목이 없습니다.",
  accounts_list_holdings_line: "{quantity}주 · {price}",
  accounts_list_holdings_no_price: "시세 없음",
  accounts_list_holdings_price: "주당 {price}원",
  accounts_list_holdings_sort_title: "보유 종목 정렬",
  accounts_list_monthly_empty: "아직 기록이 없어요.",
  accounts_list_row_in_progress: "리밸런싱 진행 중",
  accounts_list_sort_title: "계좌 정렬",
  accounts_list_sort_value_asc: "평가액 낮은 순",
  accounts_list_sort_value_desc: "평가액 높은 순",
  accounts_list_tab_accounts: "계좌",
  accounts_list_tab_holdings: "종목",
  accounts_list_tab_monthly: "월별 내역",
  accounts_list_unnamed: "이름 없는 계좌",
  accounts_monthly_month: "{year}년 {month}월",
  accounts_new_cash_description: "예수금·CMA·MMF 등 바로 쓸 수 있는 현금을 합쳐 적어 주세요. 비워 두면 0원으로 만들어요.",
  accounts_new_created: "계좌를 만들었어요",
  accounts_new_default_name: "{kind} {n}",
  accounts_new_import_description: "수량은 다음 단계에서 적어요.",
  accounts_new_import_from_account_detail: "{count}종목 · {kind}",
  accounts_new_import_title: "어느 계좌의 종목을 가져올까요?",
  accounts_new_kind_description: "증권사에서 만든 계좌의 유형을 골라 주세요.",
  accounts_new_leave_confirm: "그만두기",
  accounts_new_leave_description: "적은 내용은 저장되지 않아요.",
  accounts_new_leave_title: "계좌 만들기를 그만둘까요?",
  accounts_new_name_description: "비워 두면 칸에 보이는 이름으로 만들어요. 나중에 바꿀 수 있어요.",
  accounts_new_name_label: "계좌 이름",
  accounts_new_quantity_description: "비워 두면 0주로 만들어요. 나중에 계좌에서 바꿀 수 있어요.",
  accounts_new_quantity_input_label: "{name} 수량",
  accounts_new_question_cash: "현금성 자산이 얼마인가요?",
  accounts_new_question_kind: "어떤 계좌인가요?",
  accounts_new_question_name: "계좌 이름을 지어 주세요",
  accounts_new_question_quantity: "몇 주씩 갖고 있나요?",
  accounts_new_question_stocks: "어떤 종목을 갖고 있나요?",
  accounts_new_skip: "건너뛰기",
  accounts_new_source_direct: "직접 추가",
  accounts_new_source_label: "종목을 넣는 방법",
  accounts_new_source_portfolio: "포트폴리오",
  accounts_new_source_portfolio_detail: "{count}종목",
  accounts_new_source_portfolio_hint: "고른 포트폴리오에 연결돼요.",
  accounts_new_step_cash: "현금성 자산",
  accounts_new_step_kind: "유형",
  accounts_new_step_label: "{index}번째 단계 {name}",
  accounts_new_step_name: "이름",
  accounts_new_step_quantity: "수량",
  accounts_new_step_stocks: "종목",
  accounts_new_steps_label: "투자 계좌 만들기 단계",
  accounts_new_stocks_add: "종목 추가",
  accounts_new_stocks_description: "갖고 있는 종목을 골라 주세요. 수량은 다음 단계에서 적어요.",
  accounts_new_stocks_empty: "아직 고른 종목이 없어요.",
  accounts_new_stocks_import: "다른 계좌에서 가져오기",
  accounts_new_stocks_remove_label: "{name} 빼기",
  accounts_new_submit: "계좌 만들기",
  accounts_new_title: "투자 계좌 만들기",
  accounts_overview_goal_amount: "목표 {amount}",
  accounts_overview_goals_achieved: "이룬 목표",
  accounts_overview_goals_current: "진행 중인 목표",
  accounts_overview_goals_empty: "아직 목표가 없어요",
  accounts_overview_tab_goals: "목표",
  accounts_overview_title: "한눈에 보기",
  accounts_records_account_added: "계좌 추가",
  accounts_records_account_removed: "계좌 삭제",
  accounts_records_cash_added: "{name} {after} 추가",
  accounts_records_cash_changed: "{name} {before} → {after}",
  accounts_records_cash_removed: "{name} {before} 삭제",
  accounts_records_daily: "일별 기록",
  accounts_records_empty: "아직 기록이 없어요.",
  accounts_records_holding_added: "{name} {after}주 추가",
  accounts_records_holding_removed: "{name} {before}주 삭제",
  accounts_records_load_failed: "기록을 불러오지 못했어요.",
  accounts_records_month_as_of: "{date} 기준",
  accounts_records_month_change: "이전 달보다 {change}",
  accounts_records_portfolio_linked: "{portfolio}에 연결",
  accounts_records_portfolio_unlinked: "{portfolio} 연결 해제",
  accounts_records_quantity_changed: "{name} {before}주 → {after}주",
  accounts_sort_default: "기본 순서",
  accounts_tab_label: "자산",
  accounts_total_empty: "아직 기록이 없어요. 하루에 한 줄씩 남아요.",
  accounts_total_tab_records: "기록",
  accounts_total_title: "총 평가금액",
  common_app_lock_label: "앱 잠금",
  common_app_lock_reason: "자산 정보를 보려면 잠금을 해제하세요",
  common_app_lock_title: "씨드북이 잠겨 있어요",
  common_app_lock_unlock: "{kind, select, faceId {Face ID로 잠금 해제} touchId {Touch ID로 잠금 해제} fingerprint {지문으로 잠금 해제} biometric {생체 인증으로 잠금 해제} other {잠금 해제}}",
  common_app_name: "씨드북",
  common_back: "뒤로",
  common_beta_badge: "베타",
  common_biometric_enroll_reason: "생체 인증 로그인을 켭니다",
  common_biometric_enroll_title: "생체 인증 로그인 켜기",
  common_biometric_offer_enable: "사용하기",
  common_biometric_offer_title: "다음부터 {kind, select, faceId {Face ID로} touchId {Touch ID로} fingerprint {지문으로} other {생체 인증으로}} 열까요?",
  common_biometric_protection_reason: "앱 잠금과 로그인을 켭니다",
  common_biometric_sign_in_reason: "씨드북에 로그인합니다",
  common_biometric_sign_in_title: "씨드북 로그인",
  common_biometric_unlock_title: "씨드북 잠금 해제",
  common_cancel: "취소",
  common_cash_label_default: "예수금",
  common_clear: "지우기",
  common_close: "닫기",
  common_coin_label: "{metal, select, gold {금} silver {은} other {동}} 동전 ({rim, select, smooth {매끈} other {톱니}})",
  common_confirm: "확인",
  common_consent_agree: "동의하고 계속하기",
  common_consent_agree_all: "전체 동의",
  common_consent_agree_document: "{title} 동의 (필수)",
  common_consent_change_date: "{date}부터",
  common_consent_decline: "동의하지 않기",
  common_consent_decline_cancel_sign_up: "가입 취소",
  common_consent_decline_existing: "동의하기 전에는 서비스를 쓸 수 없어 로그아웃해요. 계정과 자산은 지우지 않아요.",
  common_consent_decline_leave: "나가기",
  common_consent_decline_new_sign_up: "가입을 멈추고 방금 만든 계정을 지워요. 이 기기에 있던 자산은 지우지 않아요.",
  common_consent_decline_title: "동의하지 않을까요?",
  common_consent_delete_account: "회원 탈퇴",
  common_consent_description: "씨드북을 이용하려면 아래 내용에 동의해야 해요.",
  common_consent_description_revised: "바뀐 내용을 확인하고 동의해야 씨드북을 계속 이용할 수 있어요.",
  common_consent_title: "약관에 동의해 주세요",
  common_consent_title_revised: "약관이 바뀌었어요",
  common_consent_view_document: "보기",
  common_consent_view_document_label: "{title} 보기",
  common_data_loading: "데이터를 불러오는 중...",
  common_date_full: "{year}년 {month}월 {day}일",
  common_delete: "삭제",
  common_go_back: "돌아가기",
  common_holding_unnamed: "(미지정)",
  common_later: "나중에",
  common_legal_changes_from: "{date}부터 바뀌어요.",
  common_legal_effective_date: "시행일 {date}",
  common_legal_history: "버전 기록",
  common_legal_history_current_mark: "(현재)",
  common_legal_history_effective: "{date} 시행",
  common_legal_history_upcoming_mark: "(예정)",
  common_legal_load_failed: "문서를 불러오지 못했어요.",
  common_legal_loading: "문서를 불러오는 중",
  common_legal_past_mark: "(지난 버전)",
  common_legal_privacy_title: "개인정보처리방침",
  common_legal_terms_title: "이용약관",
  common_legal_upcoming_mark: "(시행 예정)",
  common_legal_upcoming_summary: "바뀌는 내용: {summary}",
  common_legal_view_current: "지금 시행 중인 {title} 보기",
  common_legal_view_next: "바뀌는 {title} 보기",
  common_login_apple: "Apple로 로그인",
  common_login_biometric: "{kind, select, faceId {Face ID로} touchId {Touch ID로} fingerprint {지문으로} other {생체 인증으로}} 로그인",
  common_login_checking: "로그인 상태를 확인하는 중...",
  common_login_kakao: "카카오 로그인",
  common_login_last_method: "최근에 {provider, select, kakao {카카오로} other {Apple로}} 로그인했어요",
  common_login_privacy: "이름·이메일·아이디 등 타 서비스의 정보는 활용하지 않아요.",
  common_login_screen_label: "씨드북 로그인",
  common_login_tagline_first: "목표를 세우고 달성하며",
  common_login_tagline_second: "자산을 키워봐요",
  common_money_clear: "초기화",
  common_money_label: "금액",
  common_money_unit: "원",
  common_money_unit_manwon: "만원",
  common_next: "다음",
  common_not_found_description: "삭제되었거나 잘못된 링크일 수 있습니다.",
  common_onboarding_checking: "가입 단계를 확인하는 중...",
  common_onboarding_nickname_max: "{max}자까지",
  common_onboarding_nickname_reroll: "다른 닉네임 추천",
  common_onboarding_nickname_title: "어떻게 불러 드릴까요?",
  common_onboarding_profile_preview: "프로필 미리보기",
  common_price_as_of_close: "{day} 종가 기준",
  common_price_as_of_realtime: "{day} {time} 기준",
  common_price_day: "{date} ({weekday})",
  common_price_lagging: "일부 종목은 이전 시세로 계산했어요",
  common_price_today: "오늘",
  common_profile_nickname_hint: "실명이 아니어도 괜찮아요 · {max}자까지",
  common_profile_nickname_label: "닉네임",
  common_profile_nickname_placeholder: "닉네임",
  common_profile_reroll_coin: "다른 모양",
  common_profile_reroll_nickname: "다시 뽑기",
  common_profile_setup_description: "씨드북에서는 이름과 사진 대신 동전 프로필과 닉네임을 써요. 언제든 프로필에서 바꿀 수 있어요.",
  common_profile_setup_title: "프로필과 닉네임을 정해 주세요",
  common_retry: "다시 시도",
  common_save: "저장",
  common_search: "검색",
  common_start: "시작하기",
  common_stock_search_added: "{market} · {ticker} · 이미 추가됨",
  common_stock_search_empty: "검색 결과 없음",
  common_stock_search_failed: "검색에 실패했습니다",
  common_stock_search_hint: "종목명이나 종목코드를 입력해주세요",
  common_stock_search_loading: "검색 중...",
  common_stock_search_placeholder: "종목명 / 종목코드",
  common_stock_search_title: "종목 검색",
  common_storage_choice_checking: "저장 방식을 확인하는 중...",
  common_storage_choice_cloud_daily_record: "앱을 열지 않아도 평일마다 계좌 금액을 기록해요",
  common_storage_choice_cloud_moving: "기기를 바꾸거나 앱을 지워도 남아요",
  common_storage_choice_cloud_notifications: "목표를 이루거나 비중이 기준을 벗어나면 알림을 보내요",
  common_storage_choice_cloud_other_devices: "내 다른 기기에서도 볼 수 있어요",
  common_storage_choice_cloud_server: "자산 정보가 씨드북 서버에 저장돼요",
  common_storage_choice_cloud_title: "클라우드에 저장",
  common_storage_choice_current: "지금 방식",
  common_storage_choice_description_existing: "지금 방식을 그대로 쓰거나 바꿀 수 있어요. 나중에 설정에서도 바꿀 수 있어요.",
  common_storage_choice_description_new: "저장 방식은 언제든 설정에서 바꿀 수 있어요.",
  common_storage_choice_label: "저장 방식",
  common_storage_choice_local_moving: "기기를 이동하면 직접 자산 파일을 옮겨야 해요",
  common_storage_choice_local_other_devices: "내 다른 기기에서는 볼 수 없어요",
  common_storage_choice_local_private: "자산 정보가 이 기기 밖으로 나가지 않아요",
  common_storage_choice_local_title: "이 기기에만 저장",
  common_storage_choice_title_existing: "저장 방식을 확인해 주세요",
  common_storage_choice_title_new: "어디에 저장할까요?",
  common_storage_choice_to_cloud: "이 기기의 데이터를 클라우드에 올려 합쳐요. 지워지는 항목은 없고, 같은 항목은 이 기기의 내용으로 맞춰요.",
  common_storage_choice_to_local: "클라우드 데이터를 이 기기로 받아 합쳐요. 지워지는 항목은 없고, 같은 항목은 이 기기의 내용을 유지해요. 다른 기기도 각자 저장해요.",
  common_tab_bar_label: "주 메뉴",
  common_zero_won: "0원",
  error_action_failed: "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
  error_device_storage_description: "이 기기에 저장한 데이터를 여는 중에 문제가 생겼어요. 입력한 내용이 사라지지 않게 앱을 잠시 멈췄어요. 다시 시도해 주세요.",
  error_device_storage_title: "데이터를 열지 못했어요",
  error_login_account_not_linked: "연결을 해제한 로그인 수단이에요. 계정에 연결해 둔 다른 수단으로 로그인해 주세요.",
  error_login_biometric_invalidated: "생체 인증 로그인이 해제됐어요. 로그인한 뒤 다시 등록해주세요.",
  error_login_biometric_unavailable: "지금은 {kind, select, faceId {Face ID} touchId {Touch ID} fingerprint {지문} other {생체 인증}}을 쓸 수 없어요. 다른 방법으로 로그인해 주세요.",
  error_login_cancelled: "로그인을 취소했어요.",
  error_login_email_not_found: "이메일을 받지 못해 로그인할 수 없어요. 다시 로그인할 때 이메일 제공에 동의해 주세요.",
  error_login_failed: "로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
  error_login_start_over: "로그인 시간이 지났거나 요청이 끊겼어요. 처음부터 다시 시도해 주세요.",
  error_save_failed: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
  error_screen_crashed_description: "화면을 그리는 중에 문제가 생겼어요. 저장한 데이터는 그대로 남아 있어요. 다시 시도해 주세요.",
  error_screen_crashed_title: "화면을 보여 주지 못했어요",
  error_server_unreachable: "서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
  error_unknown: "알 수 없는 오류",
  error_update_required_action: "스토어에서 업데이트",
  error_update_required_description: "지금 버전은 더 이상 쓸 수 없어요. 최신 버전으로 업데이트해 주세요. 기기에 저장한 데이터는 그대로 남아 있어요.",
  error_update_required_title: "앱을 업데이트해야 계속 쓸 수 있어요",
  error_value_records_download_failed: "계좌·포트폴리오 기록 다운로드 실패: {status}",
  error_value_records_upload_failed: "계좌·포트폴리오 기록 업로드 실패: {status}",
  home_garden_detail_label: "{name} 자세히 보기",
  home_garden_empty: "아직 화분이 없어요",
  home_garden_first_action: "포트폴리오 만들기",
  home_garden_first_title: "첫 포트폴리오를 만들어 보세요",
  home_garden_goal_count: "진행 중인 목표 {count}개",
  home_garden_goal_title_amount: "{amount} 모으기",
  home_garden_grown: "🎉 식물이 {stage}{particle, select, ro {로} euro {으로} other {(으)로}} 자랐어요",
  home_garden_grown_named: "🎉 {name} 식물이 {stage}{particle, select, ro {로} euro {으로} other {(으)로}} 자랐어요",
  home_garden_no_goal_title: "목표를 정하지 않은 포트폴리오",
  home_garden_row_goal_label: "{name} 목표 도달",
  home_garden_row_label: "{name} 목표 보기",
  home_garden_set_goal: "목표 정하기",
  home_garden_set_goal_label: "{name} 목표 정하기",
  home_garden_sheet_collapse: "목록 줄이기",
  home_garden_sheet_expand: "목록 펼치기",
  home_garden_sheet_label: "정원 목록",
  home_garden_total_label: "총 평가금액",
  home_garden_total_open: "총 평가금액 자세히 보기",
  home_garden_unnamed_portfolio: "이름 없는 포트폴리오",
  home_garden_webgl_unavailable: "이 기기에서는 3D 를 그릴 수 없어요",
  home_garden_zero_won: "0원",
  home_legal_notice_from: "{date}부터",
  home_legal_notice_from_summary: "{date}부터 · {summary}",
  home_legal_notice_more: "자세히 보기",
  home_legal_notice_title: "{title}{particle, select, i {이} other {가}} 바뀌어요",
  home_notifications_bell: "알림",
  home_notifications_bell_unread: "알림, 읽지 않은 알림 {count}개",
  home_notifications_delete_title: "알림 지우기",
  home_notifications_empty_description: "목표에 닿거나 포트폴리오가 기준을 벗어나면 여기에 모여요.",
  home_notifications_empty_description_local: "새 소식이 있으면 여기에 모여요.",
  home_notifications_empty_title: "아직 받은 알림이 없어요",
  home_notifications_hide_all: "모두 지우기",
  home_notifications_hide_all_description: "지운 알림은 다시 볼 수 없어요. 새로 오는 알림은 그대로 받아요.",
  home_notifications_hide_all_title: "알림을 모두 지울까요?",
  home_notifications_hide_confirm: "지우기",
  home_notifications_hide_selected: "{count}개 지우기",
  home_notifications_kind_drift: "기준 벗어남",
  home_notifications_kind_goal: "목표 도달",
  home_notifications_kind_notice: "공지",
  home_notifications_kind_rebalancing: "리밸런싱",
  home_notifications_load_failed: "알림을 불러오지 못했어요.",
  home_notifications_load_more_failed: "알림을 더 불러오지 못했어요.",
  home_notifications_local_assets_notice: "목표·포트폴리오·리밸런싱 알림은 클라우드에 저장할 때 받을 수 있어요. 공지는 여기에서 볼 수 있어요.",
  home_notifications_mark_all_read: "모두 읽음",
  home_notifications_notice_open_link: "자세히 보기",
  home_notifications_reload: "다시 불러오기",
  home_notifications_section_earlier: "이전 알림",
  home_notifications_section_today: "오늘",
  home_notifications_section_week: "지난 7일",
  home_notifications_section_yesterday: "어제",
  home_notifications_settings: "알림 설정",
  home_notifications_time_date: "{month}월 {day}일",
  home_notifications_time_days: "{days}일 전",
  home_notifications_time_hours: "{hours}시간 전",
  home_notifications_time_minutes: "{minutes}분 전",
  home_notifications_time_now: "방금",
  home_notifications_title: "알림",
  home_notifications_unread: "읽지 않음",
  home_rebalancing_all_filled: "{account} · 매매 {total}건을 모두 체결했어요",
  home_rebalancing_many_ready_title: "리밸런싱 {count}건, 완료만 남았어요",
  home_rebalancing_many_resume_title: "진행 중인 리밸런싱 {count}건 이어가기",
  home_rebalancing_many_some_ready: "{names} · {count}건은 완료만 남았어요",
  home_rebalancing_progress: "{account} · 매매 {total}건 중 {done}건 체결",
  home_rebalancing_progress_ordered: "{account} · 매매 {total}건 중 {done}건 체결, {ordered}건 주문 중",
  home_rebalancing_ready_title: "리밸런싱 완료만 남았어요",
  home_rebalancing_resume_title: "진행 중인 리밸런싱 이어가기",
  home_rebalancing_unnamed_account: "이름 없는 계좌",
  home_sync_problem_description: "저장 위치에서 확인해 주세요",
  home_sync_problem_quarantine: "일부 변경을 저장하지 못했어요",
  home_sync_problem_stale: "며칠째 동기화되지 않았어요",
  home_sync_problem_update_required: "업데이트하면 동기화가 다시 켜져요",
  home_tab_label: "홈",
  notify_ask_allow: "알림 받기",
  notify_ask_drift_description: "기준을 벗어난 날 장이 끝나면 알려 드려요.",
  notify_ask_drift_title: "포트폴리오가 기준을 벗어나면 알려 드릴까요?",
  notify_ask_goal_description: "평가금액이 정한 목표에 닿으면 장 마감 뒤 종가로 계산해서 알려 드려요. 설정에서 언제든 바꿀 수 있어요.",
  notify_ask_goal_title: "목표에 닿으면 알려 드릴까요?",
  notify_ask_rebalancing_description: "리밸런싱을 시작하고 {days}일이 지나도 할 일이 남아 있으면 알려 드려요. 설정에서 언제든 바꿀 수 있어요.",
  notify_ask_rebalancing_title: "할 일이 남으면 알려 드릴까요?",
  notify_repeat_daily: "매일",
  notify_repeat_every_days: "{days}일마다",
  notify_repeat_once: "반복 안 함",
  portfolios_allocation_add_submit: "추가하기",
  portfolios_allocation_check_duplicate: "같은 종목이 두 번 이상 추가되었습니다.",
  portfolios_allocation_check_missing: "종목이 선택되지 않은 행이 있습니다.",
  portfolios_allocation_check_negative: "비중은 0% 이상이어야 합니다.",
  portfolios_allocation_check_ok: "비중 합이 100% 입니다.",
  portfolios_allocation_check_over: "합계가 {total}% 입니다. {max}% 이하로 맞춰주세요.",
  portfolios_allocation_check_under: "미배정 {remaining}% 가 남아 있습니다.",
  portfolios_allocation_percent_label: "목표 비중",
  portfolios_allocation_remaining: "남은 비중 {percent}%",
  portfolios_allocation_search_title: "종목 추가",
  portfolios_allocation_sheet_title: "목표 비중",
  portfolios_detail_accounts_empty: "연결된 계좌가 없어요. 연결한 계좌를 이 비중으로 리밸런싱해요.",
  portfolios_detail_accounts_link_action: "계좌 연결·해제",
  portfolios_detail_accounts_link_description: "체크한 계좌를 이 포트폴리오의 비중으로 리밸런싱해요.",
  portfolios_detail_accounts_link_title: "계좌 연결",
  portfolios_detail_accounts_linked_elsewhere: "{portfolio}에 연결됨",
  portfolios_detail_accounts_need_account: "투자 계좌를 먼저 추가한 뒤 연결할 수 있습니다.",
  portfolios_detail_accounts_other_portfolio: "다른 포트폴리오",
  portfolios_detail_accounts_unnamed: "이름 없는 계좌",
  portfolios_detail_accounts_value_line: "{type} · {value}",
  portfolios_detail_edit: "수정",
  portfolios_detail_edit_label: "포트폴리오 수정",
  portfolios_detail_no_linked_account_hint: "연결된 계좌가 없어요. 계좌 탭에서 연결하세요.",
  portfolios_detail_not_found_title: "포트폴리오를 찾을 수 없어요",
  portfolios_detail_past_goals: "지난 목표 보기",
  portfolios_detail_plant_3d_toggle: "식물 크게 보기",
  portfolios_detail_plant_action_harvest: "다음 목표 정하기",
  portfolios_detail_plant_action_set_goal: "목표 정하기",
  portfolios_detail_plant_goal_bar_label: "식물 목표 도달",
  portfolios_detail_plant_increase_amount: "+{amount} 더 모으기",
  portfolios_detail_plant_increase_percent: "+{percent}% 더 모으기",
  portfolios_detail_plant_remaining: "{target} {amount} 남았어요",
  portfolios_detail_plant_remaining_under_unit: "1만원 미만",
  portfolios_detail_plant_ripe: "목표를 달성했어요",
  portfolios_detail_plant_ripe_wish: "이제 \"{wish}\" 해 보세요",
  portfolios_detail_plant_to_goal: "목표까지",
  portfolios_detail_plant_to_next_stage: "다음 단계 {amount}까지",
  portfolios_detail_plant_to_next_stage_short: "다음 단계까지",
  portfolios_detail_principal_line: "투자원금 {amount}원 · 계좌 {count}개",
  portfolios_detail_rule_absolute_short: "비중 ±{threshold}%p",
  portfolios_detail_rule_all_within: "모든 계좌가 기준에 맞아요.",
  portfolios_detail_rule_example_any: "비중 {target} → {condition} 기준 벗어남",
  portfolios_detail_rule_example_any_condition: "조금만 달라도",
  portfolios_detail_rule_example_range: "비중 {target} → {range} 밖이면 기준 벗어남",
  portfolios_detail_rule_go_rebalance: "리밸런싱 하러 가기",
  portfolios_detail_rule_relative_short: "비중의 ±{threshold}%",
  portfolios_detail_rule_some_outside: "기준을 벗어난 계좌가 있어요.",
  portfolios_detail_rule_title: "리밸런싱 기준",
  portfolios_detail_stocks_add: "종목 추가",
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
  portfolios_detail_stocks_summary: "{count}종목 ·",
  portfolios_detail_stocks_target: "비중 {percent}%",
  portfolios_detail_stocks_total: "비중 합계 {percent}%",
  portfolios_detail_stocks_unselected: "(종목 미선택)",
  portfolios_detail_stop_goal: "목표 중지",
  portfolios_detail_stop_goal_confirm: "중지하기",
  portfolios_detail_stop_goal_confirm_description: "지금 목표는 지난 목표에 남고, 식물은 빈 화분으로 돌아가요. 새 목표를 다시 정할 수 있어요.",
  portfolios_detail_stop_goal_confirm_title: "목표를 중지할까요?",
  portfolios_detail_tab_accounts: "계좌 {count}",
  portfolios_detail_tab_goal: "목표",
  portfolios_detail_tab_records: "기록",
  portfolios_detail_tab_stocks: "종목 {count}",
  portfolios_detail_title_fallback: "포트폴리오",
  portfolios_detail_total_won: "{amount}원",
  portfolios_drift_mode_absolute: "똑같은 폭으로",
  portfolios_drift_mode_relative: "목표에 비례해서",
  portfolios_drift_rule_absolute: "비중에서 {threshold}%p 넘게",
  portfolios_drift_rule_relative: "비중의 {threshold}% 넘게",
  portfolios_drift_sheet_mode_label: "벗어남을 재는 방식",
  portfolios_drift_sheet_notify: "이 포트폴리오 비중 알림 받기",
  portfolios_drift_sheet_save: "저장",
  portfolios_drift_sheet_threshold_label: "벗어남 기준",
  portfolios_drift_sheet_title: "기준 정하기",
  portfolios_gap_cash_row: "주문가능금액",
  portfolios_goal_amount: "목표 금액",
  portfolios_goal_edit_delete: "목표 지우기",
  portfolios_goal_edit_description: "목표에 가까워질수록 자라요. 처음엔 빨리, 목표에 가까울수록 천천히 자라고, 포트폴리오가 기준 안이어야 자라요.",
  portfolios_goal_edit_save: "저장",
  portfolios_goal_error_invalid: "목표 금액을 1만원 이상으로 입력해 주세요",
  portfolios_goal_error_no_increase: "얼마나 더 모을지 적어 주세요",
  portfolios_goal_error_not_above_value: "지금 평가금액보다 큰 금액을 적어 주세요",
  portfolios_goal_error_percent_too_high: "{max}%까지 정할 수 있어요.",
  portfolios_goal_error_prices_loading: "시세를 불러오는 중이에요",
  portfolios_goal_error_ripe: "목표를 달성했어요 — 다음 목표를 정해요",
  portfolios_goal_increase_amount: "만원 단위",
  portfolios_goal_increase_amount_label: "더 모을 금액",
  portfolios_goal_increase_current: "현재",
  portfolios_goal_increase_goal: "목표",
  portfolios_goal_increase_mode_label: "목표를 정하는 방법",
  portfolios_goal_increase_percent: "% 단위",
  portfolios_goal_increase_percent_label: "더 모을 비율",
  portfolios_goal_new_amount_description: "부담 없이 정해도 돼요. 나중에 바꿀 수 있어요.",
  portfolios_goal_new_kind_description: "씨앗부터 시작해 목표에 가까워질수록 자라요.",
  portfolios_goal_new_kind_label: "식물 종류",
  portfolios_goal_new_question_amount: "얼마나 더 모을까요?",
  portfolios_goal_new_question_kind: "어떤 식물을 심을까요?",
  portfolios_goal_new_question_wish: "목표를 이루면 무엇을 하고 싶나요?",
  portfolios_goal_new_step_label: "{index}번째 단계 {name}",
  portfolios_goal_new_steps_label: "목표 정하기 단계",
  portfolios_goal_new_submit: "목표 정하기",
  portfolios_goal_new_title: "목표 정하기",
  portfolios_goal_new_wish_intro: "목표를 이루었을 때 알려 드려요.",
  portfolios_goal_new_wish_placeholder: "예: 오마카세 먹으러 가기",
  portfolios_goal_not_found_title: "목표를 찾을 수 없어요",
  portfolios_goal_period_in_progress: "진행 중",
  portfolios_goal_period_ripe: "목표를 달성했어요",
  portfolios_goal_records: "달성 기록",
  portfolios_goal_records_empty: "아직 이룬 단계가 없어요",
  portfolios_goal_screen_title: "목표",
  portfolios_goal_step_flower: "꽃",
  portfolios_goal_stopped: "중지함",
  portfolios_goal_wish: "이루면 하고 싶은 일",
  portfolios_goal_wish_empty: "아직 적지 않았어요",
  portfolios_goal_wish_none: "적지 않았어요",
  portfolios_goal_wish_past: "이루면 하고 싶었던 일",
  portfolios_import_candidate_added: "{ticker} · 이미 추가됨",
  portfolios_import_candidate_percent: "{ticker} · 비중 {percent}%",
  portfolios_import_candidate_picked: "{ticker} · 다른 곳에서 선택됨",
  portfolios_import_description: "계좌나 다른 포트폴리오의 종목을 골라 추가해요",
  portfolios_import_no_accounts: "보유 종목이 있는 계좌가 없어요.",
  portfolios_import_no_portfolios: "종목이 있는 다른 포트폴리오가 없어요.",
  portfolios_import_none: "가져올 수 있는 종목이 없어요.",
  portfolios_import_source_accounts: "계좌 {count}",
  portfolios_import_source_label: "가져올 곳",
  portfolios_import_source_portfolios: "포트폴리오 {count}",
  portfolios_import_submit: "{count}개 추가",
  portfolios_import_submit_empty: "종목을 선택하세요",
  portfolios_import_title: "가져오기",
  portfolios_import_unnamed_account: "이름 없는 계좌",
  portfolios_link_blocked_outside: "포트폴리오에 없는 종목 {count}개",
  portfolios_list_account_count: "계좌 {count}개",
  portfolios_list_add: "포트폴리오 추가",
  portfolios_list_count: "{count}개 포트폴리오",
  portfolios_list_empty_action: "첫 포트폴리오 만들기",
  portfolios_list_empty_description: "목표 비중을 정의하면 리밸런싱 탭에서 실제 보유와 비교할 수 있어요.",
  portfolios_list_empty_title: "포트폴리오가 없어요",
  portfolios_list_no_account: "연결 계좌 없음",
  portfolios_list_stock_count: "{count}종목",
  portfolios_move_confirm: "이동",
  portfolios_move_linked_now: "{account}은(는) 지금 {portfolio}에 연결돼 있어요.",
  portfolios_move_this_portfolio: "이 포트폴리오",
  portfolios_move_title: "정말 이동하시겠습니까?",
  portfolios_move_unlinked_after: "{target}(으)로 옮기면 {portfolio}와의 연결은 해제돼요.",
  portfolios_new_accounts_description: "고르지 않아도 돼요. 나중에 포트폴리오의 계좌 탭에서 연결할 수 있어요.",
  portfolios_new_accounts_moving: "{portfolio}에서 옮겨요",
  portfolios_new_created: "포트폴리오를 만들었어요",
  portfolios_new_default_name: "포트폴리오 {n}",
  portfolios_new_drift_description: "비중이 이 기준을 벗어나면 리밸런싱할 때예요. 나중에 바꿀 수 있어요.",
  portfolios_new_leave_confirm: "그만두기",
  portfolios_new_leave_description: "적은 내용은 저장되지 않아요.",
  portfolios_new_leave_title: "포트폴리오 만들기를 그만둘까요?",
  portfolios_new_name_hint: "나중에 바꿀 수 있어요.",
  portfolios_new_name_label: "포트폴리오 이름",
  portfolios_new_name_placeholder: "예: 노후 준비",
  portfolios_new_pick_description: "다음 단계에서 종목마다 비중을 정해요.",
  portfolios_new_question_accounts: "이 포트폴리오로 관리할 계좌를 골라 주세요",
  portfolios_new_question_drift: "리밸런싱 기준을 정해 주세요",
  portfolios_new_question_name: "포트폴리오 이름을 지어 주세요",
  portfolios_new_question_pick: "어떤 종목을 담을까요?",
  portfolios_new_question_stocks: "종목마다 비중을 정해 주세요",
  portfolios_new_step_accounts: "계좌",
  portfolios_new_step_drift: "리밸런싱 기준",
  portfolios_new_step_label: "{index}번째 단계 {name}",
  portfolios_new_step_name: "이름",
  portfolios_new_step_pick: "종목",
  portfolios_new_step_weights: "비중",
  portfolios_new_steps_label: "포트폴리오 만들기 단계",
  portfolios_new_stocks_description: "나중에 포트폴리오에서 바꿀 수 있어요.",
  portfolios_new_stocks_empty: "아직 고른 종목이 없어요.",
  portfolios_new_stocks_fill_from_account: "{account} 종목으로 채우기",
  portfolios_new_stocks_over: "{percent}% 넘었어요",
  portfolios_new_stocks_remaining: "{percent}% 남았어요",
  portfolios_new_submit: "포트폴리오 만들기",
  portfolios_new_title: "포트폴리오 만들기",
  portfolios_new_under_confirm: "이대로 넘어가기",
  portfolios_new_under_description: "남은 {remaining}%는 현금으로 두는 것으로 봐요. 이대로 넘어갈까요?",
  portfolios_new_under_title: "비중 합계가 {total}%예요",
  portfolios_past_goals_empty: "아직 지난 목표가 없어요",
  portfolios_past_goals_title: "지난 목표",
  portfolios_plant_bar_blocked_by_drift: "비중을 맞추면 자라요",
  portfolios_plant_bar_goal_reached: "목표 달성!",
  portfolios_plant_bar_ripe: "목표를 달성했어요",
  portfolios_plant_condition_both: "{wilt} · {rain}",
  portfolios_plant_fern_stage_bloom: "꽃·열매",
  portfolios_plant_fern_stage_sapling: "어린 잎",
  portfolios_plant_fern_stage_seed: "씨앗",
  portfolios_plant_fern_stage_sprout: "새순",
  portfolios_plant_fern_stage_tree: "고사리",
  portfolios_plant_kind_fern: "고사리",
  portfolios_plant_kind_tree: "나무",
  portfolios_plant_no_goal: "아직 설정된 목표가 없어요",
  portfolios_plant_rain: "비가 와요",
  portfolios_plant_rain_heavy: "비가 많이 와요",
  portfolios_plant_rebalance_mark: "기준 벗어남",
  portfolios_plant_stage_bloom: "꽃·열매",
  portfolios_plant_stage_sapling: "묘목",
  portfolios_plant_stage_seed: "씨앗",
  portfolios_plant_stage_sprout: "새싹",
  portfolios_plant_stage_tree: "나무",
  portfolios_plant_wilt_heavy: "많이 시들었어요",
  portfolios_plant_wilt_light: "시들기 시작했어요",
  portfolios_plant_wilt_medium: "시들해요",
  portfolios_records_account_linked: "{account} 연결",
  portfolios_records_account_unlinked: "{account} 연결 해제",
  portfolios_records_criteria_changed: "기준 변경",
  portfolios_records_drift_ended: "기준 안으로",
  portfolios_records_drift_started: "기준 벗어남",
  portfolios_records_empty: "연결한 계좌가 있으면 기록이 쌓여요.",
  portfolios_records_rebalancing_completed: "리밸런싱 완료",
  portfolios_settings_delete: "삭제",
  portfolios_settings_delete_confirm_description: "목표 비중과 메모가 모두 삭제됩니다.",
  portfolios_settings_delete_confirm_title: "\"{name}\" 포트폴리오를 삭제할까요?",
  portfolios_settings_name_label: "포트폴리오 이름",
  portfolios_settings_name_placeholder: "포트폴리오 이름",
  portfolios_settings_save: "저장",
  portfolios_settings_title: "포트폴리오 수정",
  portfolios_stocks_locked: "연결된 계좌가 있어 담긴 종목은 뺄 수 없어요.",
  portfolios_tab_label: "포트폴리오",
  portfolios_weights_edit: "비중 수정",
  portfolios_weights_input_label: "{name} 비중",
  portfolios_weights_leave_confirm: "버리기",
  portfolios_weights_leave_description: "저장하지 않으면 바꾼 내용이 사라져요.",
  portfolios_weights_leave_title: "바꾼 내용을 버릴까요?",
  portfolios_weights_remove_label: "{name} 빼기",
  portfolios_weights_split_evenly: "똑같이 나누기",
  portfolios_weights_under_save_confirm: "이대로 저장",
  portfolios_weights_under_save_description: "남은 {remaining}%는 현금으로 두는 것으로 봐요. 이대로 저장할까요?",
  portfolios_wish_sheet_description: "고치면 이력에 남아요",
  portfolios_wish_sheet_history: "고친 이력",
  portfolios_wish_sheet_history_cleared: "지웠어요",
  portfolios_wish_sheet_history_first: "처음",
  portfolios_wish_sheet_input_label: "이루면 하고 싶은 일",
  portfolios_wish_sheet_placeholder: "목표를 달성하면 하고 싶은 일을 적어 보세요",
  portfolios_wish_sheet_save: "저장",
  portfolios_wish_sheet_title: "이루면 하고 싶은 일",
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
  rebalancing_account_block_no_trades: "지금은 사고팔 종목이 없어요.",
  rebalancing_account_block_outside_holdings: "포트폴리오에 없는 종목을 정리한 뒤 시작할 수 있어요.",
  rebalancing_account_block_prices_failed: "시세를 다시 확인한 뒤 시작할 수 있어요.",
  rebalancing_account_block_prices_loading: "시세를 불러오는 중이에요.",
  rebalancing_account_block_prices_missing: "시세를 찾을 수 없는 종목을 바꾸거나 뺀 뒤 시작할 수 있어요.",
  rebalancing_account_calculate: "리밸런싱 계산",
  rebalancing_account_clean_up_holdings: "계좌에서 종목 정리하기",
  rebalancing_account_drift_all_within: "모든 종목이 기준 안에 있어요",
  rebalancing_account_drift_breached: "기준을 벗어난 종목 {count}개",
  rebalancing_account_drift_fold: "접기",
  rebalancing_account_drift_rule: "기준: {rule} 벗어나면",
  rebalancing_account_drift_show_rest: "나머지 {count}개 보기",
  rebalancing_account_drift_within_header: "기준 안의 종목",
  rebalancing_account_edit_portfolio: "포트폴리오 수정",
  rebalancing_account_empty: "이 계좌에 보유 종목과 거래 가능 금액이 없습니다. 종목을 추가하거나 거래 가능 금액을 입력하세요.",
  rebalancing_account_in_progress_action: "진행 중인 리밸런싱 보기",
  rebalancing_account_in_progress_notice: "이 계좌에 진행 중인 리밸런싱이 있어요. 먼저 마치거나 삭제한 뒤 새로 시작할 수 있어요.",
  rebalancing_account_negative_cash: "현금이 마이너스(미수)예요. 그만큼 매수는 줄이고 매도는 늘려 계산해요.",
  rebalancing_account_percent_line: "비중 {target}% · 지금 {actual}%",
  rebalancing_account_prices_needed_for_plan: "종목 시세를 모두 알아야 계산할 수 있어요.",
  rebalancing_account_prices_needed_for_weights: "종목 시세를 모두 알아야 비중을 계산할 수 있어요.",
  rebalancing_account_recheck_prices: "시세 다시 확인",
  rebalancing_account_start: "리밸런싱 시작",
  rebalancing_account_tradable_all_cash: "현금성 자산 전부",
  rebalancing_account_tradable_cash: "현금성 자산 {amount}",
  rebalancing_account_tradable_reset: "되돌리기",
  rebalancing_account_tradable_title: "거래 가능 금액",
  rebalancing_complete_account_deleted: "계좌가 삭제되어 반영할 수 없어요. 기록만 남겨요.",
  rebalancing_complete_apply: "계좌에 반영하기",
  rebalancing_complete_cash_label: "주문가능금액",
  rebalancing_complete_cash_short: "현금이 {shortfall}원 모자라요. 계좌 현금이 {after}(부족)으로 남아요.",
  rebalancing_complete_cash_short_badge: "부족",
  rebalancing_complete_filled_price: "체결가 {price}원",
  rebalancing_complete_no_changes: "계좌에 반영할 매매가 없어요.",
  rebalancing_complete_quantity_change: "{change}주",
  rebalancing_complete_record_only_notice: "계좌는 그대로 두고 기록만 남겨요. 나중에 이 기록을 계좌에 반영할 수는 없어요.",
  rebalancing_complete_skipped: "{names}은(는) 예상 수량이 없거나 보유하지 않은 종목이라 반영하지 않아요.",
  rebalancing_complete_stop_notice: "남은 매매 {count}건은 하지 않은 것으로 기록되고, 계좌에도 반영되지 않아요.",
  rebalancing_complete_stop_ordered: "주문 중인 {count}건은 증권사 앱에서 따로 취소해 주세요.",
  rebalancing_complete_stop_partial: "부분 체결된 {count}건은 체결된 수량만 반영돼요.",
  rebalancing_complete_submit: "{apply, select, apply {계좌에 반영하고 } record {기록만 남기고 } other {}}{kind, select, stop {중단하기} other {완료하기}}",
  rebalancing_complete_title: "리밸런싱을 완료할까요?",
  rebalancing_complete_title_stop: "리밸런싱을 중단할까요?",
  rebalancing_date_month_day: "{month}월 {day}일",
  rebalancing_date_with_year: "{year}년 {month}월 {day}일",
  rebalancing_detail_no_portfolio_action: "포트폴리오로 이동",
  rebalancing_detail_no_portfolio_title: "연결된 포트폴리오가 없어요",
  rebalancing_detail_no_targets_action: "포트폴리오 설정으로",
  rebalancing_detail_no_targets_description: "\"{name}\" 포트폴리오에서 목표 종목과 비중을 먼저 설정해주세요.",
  rebalancing_detail_no_targets_title: "목표 비중이 없어요",
  rebalancing_detail_not_found_action: "리밸런싱 목록으로",
  rebalancing_detail_not_found_title: "계좌를 찾을 수 없어요",
  rebalancing_home_badge_ready: "완료하기",
  rebalancing_home_badge_stopped: "중단",
  rebalancing_home_completed_empty: "아직 완료한 리밸런싱이 없어요. 매매를 모두 마치고 완료하면 여기에 기록돼요.",
  rebalancing_home_completed_month: "{year}년 {month}월",
  rebalancing_home_empty_description: "계좌를 골라 목표 비중과의 차이를 계산하고, 사고팔 종목을 매매 목록으로 만들어 하나씩 처리하세요.",
  rebalancing_home_empty_title: "진행 중인 리밸런싱이 없어요",
  rebalancing_home_in_progress_empty: "진행 중인 리밸런싱이 없어요.",
  rebalancing_home_new: "새 리밸런싱",
  rebalancing_home_ready_hint: "모든 매매를 마쳤어요. 눌러서 리밸런싱을 완료하세요.",
  rebalancing_home_started_on: "{date} 시작",
  rebalancing_home_tab_completed: "완료 기록 {count}",
  rebalancing_home_tab_in_progress: "진행 중 {count}",
  rebalancing_home_unnamed_account: "이름 없는 계좌",
  rebalancing_list_empty_action: "계좌 탭으로 이동",
  rebalancing_list_empty_description: "투자 계좌를 추가하고 포트폴리오에 연결하면 계좌별로 리밸런싱할 수 있어요.",
  rebalancing_list_empty_title: "투자 계좌가 없어요",
  rebalancing_list_group_outside: "기준 벗어남",
  rebalancing_list_group_unknown: "판단 불가",
  rebalancing_list_group_unlinked: "연결된 포트폴리오 없음",
  rebalancing_list_group_within: "기준 안",
  rebalancing_list_in_progress: "리밸런싱 진행 중 {done}/{total}",
  rebalancing_list_status_outside: "{name} · 기준 벗어남",
  rebalancing_list_status_unknown: "{name} · 판단 불가",
  rebalancing_list_status_within: "{name} · 기준 안",
  rebalancing_list_unlinked: "연결된 포트폴리오 없음",
  rebalancing_list_unnamed_account: "이름 없는 계좌",
  rebalancing_live_channel_name: "리밸런싱 진행",
  rebalancing_live_compact_done: "다 끝남",
  rebalancing_live_compact_remaining: "남은 {count}건",
  rebalancing_live_done_detail: "눌러서 리밸런싱을 마무리하세요",
  rebalancing_live_position: "{current}/{count}",
  rebalancing_live_price: "주당 {price}원",
  rebalancing_live_quantity: "{quantity}주",
  rebalancing_live_remaining: "남은 거래 {count}건",
  rebalancing_live_title: "{account} 리밸런싱 중",
  rebalancing_new_screen_title: "새 리밸런싱",
  rebalancing_no_portfolio_description: "포트폴리오의 계좌 탭에서 이 계좌를 연결하면 목표 비중대로 리밸런싱할 수 있어요.",
  rebalancing_outside_holdings_blocking_description: "{list}. 포트폴리오에 종목을 추가하거나 계좌에서 정리한 뒤 시작해 주세요.",
  rebalancing_outside_holdings_blocking_title: "포트폴리오에 없는 종목이 있어 리밸런싱을 시작할 수 없어요",
  rebalancing_outside_holdings_description: "{list}. 이 종목의 금액은 목표 비중 계산에 넣지 않아요.",
  rebalancing_outside_holdings_item: "{name} {quantity}주",
  rebalancing_outside_holdings_title: "포트폴리오에 없는 종목은 리밸런싱에서 제외하고 계산해요",
  rebalancing_plan_section_count: "{count}건",
  rebalancing_plan_section_total: "총 {total}원",
  rebalancing_price_age_days: "지금보다 {count}일 전 가격이에요. 시세가 달라졌을 수 있어요.",
  rebalancing_price_age_hours: "지금보다 {count}시간 전 가격이에요. 시세가 달라졌을 수 있어요.",
  rebalancing_price_age_minutes: "지금보다 {count}분 전 가격이에요. 시세가 달라졌을 수 있어요.",
  rebalancing_result_cash_label: "주문가능금액",
  rebalancing_result_cash_short: "(부족)",
  rebalancing_result_target: "목표 {percent}",
  rebalancing_result_title: "리밸런싱 결과",
  rebalancing_session_cash_added: "새로 넣은 돈 {amount} 포함",
  rebalancing_session_cash_expected_label: "남은 거래를 다 하면",
  rebalancing_session_cash_held: "사는 주문에 {amount}원 묶임",
  rebalancing_session_cash_kept: "남겨 둔 돈 {amount} 제외",
  rebalancing_session_cash_short: "이대로면 돈이 모자라요. 사는 수량을 줄여서 기록하세요.",
  rebalancing_session_cash_title: "쓸 수 있는 돈",
  rebalancing_session_complete: "리밸런싱 완료하기",
  rebalancing_session_completed_notice: "모든 매매를 마쳤어요. 리밸런싱 기록에 남았습니다.",
  rebalancing_session_delete: "삭제",
  rebalancing_session_delete_completed_description: "완료 기록에서 사라집니다. 계좌에 반영한 내용은 그대로예요.",
  rebalancing_session_delete_in_progress_description: "기록한 주문과 체결이 함께 사라지고, 계좌에는 반영되지 않아요.",
  rebalancing_session_delete_label: "리밸런싱 삭제",
  rebalancing_session_delete_title: "이 리밸런싱을 삭제할까요?",
  rebalancing_session_list_count: "{count}건",
  rebalancing_session_list_title: "거래할 종목",
  rebalancing_session_list_title_ended: "거래 내역",
  rebalancing_session_not_found_action: "리밸런싱 목록으로",
  rebalancing_session_not_found_title: "리밸런싱을 찾을 수 없어요",
  rebalancing_session_price_as_of_missing: "가격 기준 시각이 기록되지 않았어요",
  rebalancing_session_record_one_by_one: "하나씩 기록하기",
  rebalancing_session_sell_first_hint: "판 금액은 쓸 수 있는 돈에 더해져요.",
  rebalancing_session_sort_eval_asc: "평가액 낮은 순",
  rebalancing_session_sort_eval_desc: "평가액 높은 순",
  rebalancing_session_sort_name_asc: "이름 오름차순",
  rebalancing_session_sort_name_desc: "이름 내림차순",
  rebalancing_session_sort_title: "매매 정렬",
  rebalancing_session_stop_remaining: "남은 {count}건은 하지 않고 끝내기",
  rebalancing_session_stopped_notice: "매매 {count}건을 하지 않고 중단했어요. 리밸런싱 기록에 남았습니다.",
  rebalancing_session_title_fallback: "리밸런싱",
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
  rebalancing_steps_all_done_description: "아래에서 리밸런싱을 마무리하세요.",
  rebalancing_steps_all_done_title: "모든 거래를 마쳤어요",
  rebalancing_steps_next: "다음 거래",
  rebalancing_steps_previous: "이전 거래",
  rebalancing_steps_price_suffix: "에",
  rebalancing_steps_progress_label: "거래 진행",
  rebalancing_steps_shortfall: "쓸 수 있는 돈보다 {amount} 많아요",
  rebalancing_steps_show_all: "전체 {count}건 보기",
  rebalancing_steps_step_label: "{index}번째 거래 {name}",
  rebalancing_steps_verb_bought: "매수했어요",
  rebalancing_steps_verb_buy: "매수",
  rebalancing_steps_verb_buying: "매수 중",
  rebalancing_steps_verb_sell: "매도",
  rebalancing_steps_verb_selling: "매도 중",
  rebalancing_steps_verb_sold: "매도했어요",
  rebalancing_tab_label: "리밸런싱",
  rebalancing_task_amount: "{amount}원",
  rebalancing_task_buy: "매수",
  rebalancing_task_ended_filled: "끝남",
  rebalancing_task_ended_ordered: "거래 안 됨",
  rebalancing_task_ended_pending: "안 함",
  rebalancing_task_partially_filled: "{filled}주 거래됨 · 남은 {remaining}주",
  rebalancing_task_planned_quantity: "계산 {quantity}주",
  rebalancing_task_price_per_share: "주당 {price}원",
  rebalancing_task_quantity: "{quantity}주",
  rebalancing_task_sell: "매도",
  rebalancing_task_status_filled: "끝남",
  rebalancing_task_status_ordered: "주문함",
  rebalancing_task_status_partial: "일부 거래됨",
  rebalancing_task_total: "총 {total}원",
  rebalancing_task_total_and_planned: "총 {total}원 · 계산 {quantity}주",
  rebalancing_task_unnamed: "(미선택)",
  rebalancing_trade_all_filled: "다 거래됐어요",
  rebalancing_trade_amend_too_small: "이미 거래된 {filled}주보다 많아야 해요",
  rebalancing_trade_amount_label: "거래 금액",
  rebalancing_trade_cancel_edit: "고치기 취소",
  rebalancing_trade_cancel_order: "주문 취소",
  rebalancing_trade_cancel_remaining_order: "남은 주문 취소",
  rebalancing_trade_cash_label: "쓸 수 있는 돈",
  rebalancing_trade_change_order: "주문 바꾸기",
  rebalancing_trade_change_record: "기록 바꾸기",
  rebalancing_trade_edit_order: "주문 고치기",
  rebalancing_trade_edit_record: "기록 고치기",
  rebalancing_trade_ended_description: "완료하거나 중단한 리밸런싱의 매매는 고칠 수 없어요.",
  rebalancing_trade_ended_title: "끝난 리밸런싱이에요",
  rebalancing_trade_fill_hint: "남은 주문 {remaining}주",
  rebalancing_trade_fill_hint_partial: "남은 주문 {remaining}주 중 일부 · 나머지 {rest}주는 주문한 채로 남아요",
  rebalancing_trade_filled_now: "바로 거래됨",
  rebalancing_trade_headline: "{label} · 계산 {quantity}주",
  rebalancing_trade_headline_with_price: "{label} · 계산 {quantity}주 · {price}원 기준",
  rebalancing_trade_not_found_title: "매매를 찾을 수 없어요",
  rebalancing_trade_order_line: "주문 {quantity}주 · 1주 {price}원",
  rebalancing_trade_order_partial: "주문 {quantity}주 중 {filled}주 거래됨",
  rebalancing_trade_oversold: "보유한 {held}주보다 많아요. 보유 수량까지만 계좌에 반영돼요.",
  rebalancing_trade_partially_filled: "일부만 거래됐어요",
  rebalancing_trade_price_filled: "거래된 가격 (1주)",
  rebalancing_trade_price_hint_fill_empty: "거래된 1주 가격을 입력하세요",
  rebalancing_trade_price_hint_order_empty: "주문한 1주 가격을 입력하세요",
  rebalancing_trade_price_hint_start: "시작할 때 가격 {price}원",
  rebalancing_trade_price_hint_tick: "한 칸 {tick}원",
  rebalancing_trade_price_ordered: "주문한 가격 (1주)",
  rebalancing_trade_primary_filled: "저장",
  rebalancing_trade_primary_ordered: "거래가 끝났어요",
  rebalancing_trade_primary_pending: "증권사에서 주문했어요",
  rebalancing_trade_quantity_differs: "계산 {quantity}주와 달라요 · 쓸 수 있는 돈이 남거나 모자랄 수 있어요",
  rebalancing_trade_quantity_more: "이번에 더 {action, select, sell {판} other {산}} 수량",
  rebalancing_trade_quantity_ordered: "주문한 수량",
  rebalancing_trade_quantity_traded: "{action, select, sell {판} other {산}} 수량",
  rebalancing_trade_record: "기록하기",
  rebalancing_trade_save_amend: "고친 주문 저장",
  rebalancing_trade_shortfall: "쓸 수 있는 돈이 {amount}원 모자라요. 그대로 기록하면 리밸런싱을 마칠 때 계좌 현금이 −{amount}원으로 남아요.",
  rebalancing_trade_shortfall_confirm: "모자란 {amount}원은 현금 마이너스로 두고 기록할게요",
  rebalancing_trade_status_label: "{action, select, sell {매도} other {매수}}{status, select, ordered { 주문함} filled { 끝남} partial { 일부 거래됨} other {}}",
  rebalancing_trade_step_down: "{step} 내리기",
  rebalancing_trade_step_share: "1주",
  rebalancing_trade_step_tick: "한 칸",
  rebalancing_trade_step_up: "{step} 올리기",
  rebalancing_trade_title_fallback: "매매",
  rebalancing_trade_undo_record: "기록 취소",
  rebalancing_trade_unit_shares: "주",
  rebalancing_trade_unit_won: "원",
  rebalancing_trade_use_affordable: "살 수 있는 {quantity}주로 바꾸기",
  rebalancing_unpriced_blocking_title: "시세를 모르는 종목이 있어 리밸런싱을 시작할 수 없어요",
  rebalancing_unpriced_failed: "{names}: 시세를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 확인해 주세요.",
  rebalancing_unpriced_missing: "{names}: 시세를 찾을 수 없어요. 상장폐지됐거나 거래되지 않는 종목일 수 있어요.",
  rebalancing_unpriced_missing_hint: "다시 확인해도 같으면 포트폴리오의 종목 비중에서 빼거나 다른 종목으로 바꿔 주세요. 그 종목을 보유 중이면 계좌에서도 정리해야 시작할 수 있어요.",
  rebalancing_unpriced_title: "시세를 모르는 종목이 있어요",
  settings_backup_check_failed: "파일을 확인하지 못했어요. 다시 시도해 주세요.",
  settings_backup_confirm_description: "파일에 담긴 항목은 지금 데이터를 덮어써요. 필요하면 먼저 내보내기로 백업해 두세요.",
  settings_backup_confirm_title: "데이터를 가져올까요?",
  settings_backup_corrupt: "파일이 손상돼 열 수 없어요. 다시 내보낸 파일로 시도해 주세요.",
  settings_backup_device_save_failed: "이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.",
  settings_backup_export_detail: "계좌 {accounts} · 포트폴리오 {portfolios} · 리밸런싱 {rebalancings}개를 백업 파일로 저장해요",
  settings_backup_export_failed: "백업 파일을 만들지 못했어요. 다시 시도해 주세요.",
  settings_backup_export_failed_title: "내보내지 못했어요",
  settings_backup_export_sheet_description: "다른 기기에서도, 앱을 다시 깐 뒤에도 이 파일로 데이터를 되살릴 수 있어요.",
  settings_backup_export_sheet_title: "백업 파일 내보내기",
  settings_backup_export_submit: "내보내기",
  settings_backup_export_title: "데이터 내보내기",
  settings_backup_import_cloud_blocked: "클라우드에 저장 중에 가져오면 데이터가 꼬일 수 있어 막아 두었어요. 설정의 저장 위치에서 이 기기에만 저장으로 바꾼 뒤 가져와 주세요.",
  settings_backup_import_cloud_detail: "클라우드에 저장 중에 가져오면 데이터가 꼬일 수 있어 막아 두었어요. 이 기기에만 저장으로 바꾼 뒤 가져와 주세요",
  settings_backup_import_detail: "내보낸 씨드북 백업 파일의 항목으로 지금 데이터를 바꿔요",
  settings_backup_import_title: "데이터 가져오기",
  settings_backup_load_failed_title: "불러오지 못했어요",
  settings_backup_lock_detail: "파일을 열 때 비밀번호를 물어요",
  settings_backup_lock_title: "비밀번호로 잠그기",
  settings_backup_not_seedbook_file: "씨드북 백업 파일이 아니에요. 씨드북에서 내보낸 백업 파일을 골라 주세요.",
  settings_backup_overwrite: "덮어쓰기",
  settings_backup_password_confirm_label: "비밀번호 확인",
  settings_backup_password_description: "{min}자 이상",
  settings_backup_password_forget_warning: "비밀번호를 잊으면 이 파일을 열 수 없어요. 비밀번호는 어디에도 저장하지 않아 씨드북도 찾아 드릴 수 없어요.",
  settings_backup_password_label: "비밀번호",
  settings_backup_password_mismatch: "비밀번호가 서로 달라요",
  settings_backup_read_failed: "파일을 읽지 못했어요. 다시 시도해 주세요.",
  settings_backup_restored_description: "확인을 누르면 화면을 새로 불러와요.",
  settings_backup_restored_title: "데이터를 불러왔어요",
  settings_backup_save_failed: "데이터를 저장하지 못했어요. 다시 시도해 주세요.",
  settings_backup_too_new: "더 새 버전의 앱에서 내보낸 파일이에요. 앱을 업데이트한 뒤 불러오세요.",
  settings_backup_unlock_description: "내보낼 때 정한 비밀번호를 입력해 주세요.",
  settings_backup_unlock_submit: "열기",
  settings_backup_unlock_title: "잠긴 백업 파일이에요",
  settings_backup_unsupported: "이 앱에서 열 수 없는 파일이에요. 앱을 업데이트한 뒤 다시 시도해 주세요.",
  settings_backup_wrong_password: "비밀번호가 맞지 않아요",
  settings_biometric_login_failed: "앱 잠금은 켰어요. 로그인에는 아직 쓸 수 없어요. 잠시 뒤 다시 시도해 주세요",
  settings_biometric_login_reauth: "앱 잠금은 켰어요. 로그인에도 쓰려면 로그아웃한 뒤 다시 로그인해서 켜 주세요",
  settings_biometric_off: "꺼짐 · 앱 잠금과 로그인에 써요",
  settings_biometric_on: "켜짐 · 앱을 열거나 {minutes}분 넘게 떠나 있으면 잠기고, 로그인에도 써요",
  settings_biometric_title: "{kind, select, faceId {Face ID} touchId {Touch ID} fingerprint {지문} other {생체 인증}} 사용",
  settings_delete_account_confirm: "탈퇴하기",
  settings_delete_account_description: "탈퇴하면 계좌·포트폴리오·리밸런싱 기록과 설정이 서버와 이 기기에서 모두 삭제되고 되돌릴 수 없어요.",
  settings_delete_account_failed: "탈퇴하지 못했어요. 잠시 후 다시 시도해주세요.",
  settings_delete_account_reauth_action: "다시 로그인",
  settings_delete_account_reauth_description: "보안을 위해 로그인한 지 하루가 지나면 탈퇴 전에 다시 로그인해야 해요.",
  settings_delete_account_reauth_title: "다시 로그인이 필요해요",
  settings_delete_account_title: "회원 탈퇴",
  settings_delete_agree: "안내 내용을 확인했어요",
  settings_delete_notice_plants: "키운 식물과 프로필(아바타·닉네임)도 함께 지워져요",
  settings_delete_notice_records: "계좌·포트폴리오·리밸런싱 기록과 설정이 서버와 이 기기에서 모두 지워지고 되돌릴 수 없어요",
  settings_delete_notice_rejoin: "같은 로그인 수단으로 다시 가입하면 새 계정으로 시작해요",
  settings_delete_title: "{name}님, 탈퇴하기 전에 확인해 주세요",
  settings_drift_by_portfolio_section: "포트폴리오별",
  settings_drift_intro: "기준을 벗어난 날 장이 끝나면 알려요.",
  settings_drift_portfolio_detail: "{rule} 넘게 벗어나면",
  settings_drift_repeat_section: "알림 반복",
  settings_login_intro: "여기 연결한 수단으로만 이 계정에 로그인할 수 있어요.",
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
  settings_notifications_blocked_in_app_inbox: "휴대폰에서 씨드북 알림이 꺼져 있어요. 켜기 전까지는 알림함에서만 볼 수 있어요.",
  settings_notifications_blocked_inbox: "알림이 꺼져 있어요. 휴대폰 설정 → 씨드북 → 알림에서 허용하면 알림으로도 받아요.",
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
  settings_notifications_live_blocked: "휴대폰 설정에서 씨드북의 잠금화면 표시가 꺼져 있어요.",
  settings_notifications_live_detail: "리밸런싱 중에 잠금화면에서 남은 거래를 넘겨 볼 수 있어요. 이 기기에만 적용돼요.",
  settings_notifications_live_hide_detail: "몇 건이 끝났는지만 보여요",
  settings_notifications_live_hide_title: "종목·수량 숨기기",
  settings_notifications_live_section: "잠금화면",
  settings_notifications_live_title: "리밸런싱 진행 보이기",
  settings_notifications_local_assets_notice: "공지는 알림함에서 볼 수 있어요. 목표·포트폴리오·리밸런싱 알림은 클라우드에 저장할 때 받을 수 있어요.",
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
  settings_storage_error_device_save: "이 기기에 저장하지 못했어요",
  settings_storage_error_pending_changes: "아직 서버에 보내지 못한 변경이 있어요. 연결을 확인하고 다시 시도해 주세요",
  settings_storage_error_pull_failed: "서버 데이터를 받지 못했어요",
  settings_storage_error_push_failed: "서버에 올리지 못했어요",
  settings_storage_last_sync: "마지막 동기화: {time}",
  settings_storage_last_sync_none: "마지막 동기화: 아직 없어요",
  settings_storage_local_detail: "이 기기에만 두고 다른 기기와 맞추지 않아요",
  settings_storage_local_title: "이 기기에만 저장",
  settings_storage_moving_to_cloud: "클라우드로 옮기는 중",
  settings_storage_moving_to_local: "이 기기로 옮기는 중",
  settings_storage_progress_download: "자산 데이터를 받는 중 (1/2)",
  settings_storage_progress_history: "계좌 금액 기록을 맞추고 있어요",
  settings_storage_progress_prepare_download: "받을 데이터를 준비하고 있어요",
  settings_storage_progress_prepare_upload: "올릴 데이터를 준비하고 있어요",
  settings_storage_progress_upload: "자산 데이터를 올리는 중 (1/2)",
  settings_storage_stop_quarantine: "일부 변경을 저장하지 못했어요",
  settings_storage_stop_server_behind: "서버 업데이트를 기다리는 중이에요",
  settings_storage_stop_unauthenticated: "다시 로그인하면 동기화가 이어져요",
  settings_storage_stop_update_required: "앱을 업데이트해야 동기화가 다시 켜져요",
  settings_storage_switch_failed_title: "저장 위치를 바꾸지 못했어요",
  settings_storage_sync_time: "{month}월 {day}일 {hour}시 {minute}분",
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
  settings_version_beta_off: "정식 업데이트로 돌아왔어요",
  settings_version_beta_on: "베타 업데이트를 받아요. 앱을 다시 열면 적용돼요",
  settings_version_build: "빌드 {build}",
  settings_version_title: "버전 {version}",
  site_brand_name: "씨드북",
  site_home_app_store_badge_alt: "App Store에서 다운로드하기",
  site_home_check_example_bond: "채권",
  site_home_check_example_domestic_stock: "국내 주식",
  site_home_check_example_domestic_stock_action: "240만원 줄이기",
  site_home_check_example_foreign_stock: "해외 주식",
  site_home_check_example_foreign_stock_action: "240만원 늘리기",
  site_home_check_example_inside: "기준 안",
  site_home_check_example_title: "노후 포트폴리오 비중 확인",
  site_home_check_example_weights: "지금 {now}% · 기준 {standard}%",
  site_home_closing_title_line1: "어떤 목표부터",
  site_home_closing_title_line2: "정해 볼까요?",
  site_home_company_address_label: "주소",
  site_home_company_ceo_label: "대표",
  site_home_company_email_label: "이메일",
  site_home_company_name_label: "회사명",
  site_home_company_registration_label: "사업자등록번호",
  site_home_fact_device_only_description: "내 스마트폰에만 저장하면 자산 정보가 스마트폰 밖으로 나가지 않아요. 다른 기기에서도 보려면 클라우드 저장을 고르면 돼요.",
  site_home_fact_device_only_title: "자산 정보를 내 스마트폰에만 둘 수 있어요",
  site_home_fact_no_management_description: "증권사 계좌에 연결하거나 종목을 추천하지 않아요. 사고파는 건 내가 판단해서 내 증권사 앱에서 해요.",
  site_home_fact_no_management_title: "자산 관리를 대신하지 않아요",
  site_home_fact_no_other_use_description: "내 자산 정보를 광고에 쓰지 않고, 다른 회사에 팔거나 넘기지 않아요.",
  site_home_fact_no_other_use_title: "자산 정보를 다른 곳에 쓰지 않아요",
  site_home_fact_no_personal_info_description: "카카오·Apple 로그인에서 이름·이메일·프로필 사진을 받지 않고, 접속 IP와 기기 정보도 저장하지 않아요.",
  site_home_fact_no_personal_info_title: "개인을 특정할 수 있는 정보를 활용하지 않아요",
  site_home_facts_title: "자산 관리를 대신하지 않고, 자산 정보를 다른 곳에 쓰지 않아요",
  site_home_footer_privacy: "개인정보처리방침",
  site_home_footer_terms: "이용약관",
  site_home_get_app_note: "iPhone 앱이에요. Android는 준비하고 있어요.",
  site_home_goal_example_house_goal: "내 집 마련 1억원",
  site_home_goal_example_house_name: "내 집 마련 포트폴리오",
  site_home_goal_example_house_standard: "국내 주식 40% · 해외 주식 40% · 채권 20%",
  site_home_goal_example_retirement_goal: "노후 자금 3억원",
  site_home_goal_example_retirement_name: "노후 포트폴리오",
  site_home_goal_example_retirement_standard: "주식 60% · 채권 40%",
  site_home_goal_example_standard: "기준 {standard}",
  site_home_goal_example_travel_goal: "여행 자금 500만원",
  site_home_goal_example_travel_name: "여행 포트폴리오",
  site_home_goal_example_travel_standard: "주식 30% · 채권 70%",
  site_home_hero_description: "자산마다 목표와 기준을 정하면, 지금 어디쯤인지 보여 주고 이룬 목표는 쌓여 가요.",
  site_home_hero_garden_alt: "화분 세 개가 놓인 정원. 어린 묘목, 꽃이 피고 열매 맺은 나무, 막 돋은 고사리 새순이 있다",
  site_home_hero_garden_caption: "목표에 가까워질수록 식물이 자라요",
  site_home_hero_title_line1: "내 자산의 목표를,",
  site_home_hero_title_line2: "내 기준대로 이뤄 가요",
  site_home_meta_description: "투자 포트폴리오마다 목표와 지킬 비중을 정하고 이뤄 가요. 지금 어디쯤인지 보여 주고, 비중이 기준에서 벗어나면 알려 주고, 이룬 목표는 눈에 보이게 쌓여요.",
  site_home_meta_title: "씨드북 - 내 자산의 목표를, 내 기준대로",
  site_home_record_example_done_label: "목표 달성",
  site_home_record_example_fern_goal: "1,000만원 모으기",
  site_home_record_example_fern_source: "투자 포트폴리오 · 1년 9개월",
  site_home_record_example_fern_wish: "부모님 새 냉장고 사 드리기",
  site_home_record_example_tree_goal: "3,000만원 모으기",
  site_home_record_example_tree_source: "투자 포트폴리오 · 2년 2개월",
  site_home_record_example_tree_wish: "가족과 제주도 여행 가기",
  site_home_record_example_wish_done: "✓ 했어요",
  site_home_record_example_wish_not_yet: "아직",
  site_home_scope_accounts_description: "여러 증권사에 나뉜 계좌와 보유 종목을 한 화면에 모아 봐요.",
  site_home_scope_accounts_title: "투자 계좌",
  site_home_scope_portfolios_description: "모을 금액과 자산을 나눌 비중을 정하고, 지금 어디쯤인지 봐요.",
  site_home_scope_portfolios_title: "포트폴리오",
  site_home_scope_rebalance_description: "비중이 기준에서 벗어나면 알려 주고, 맞출 매수·매도 수량을 계산해요.",
  site_home_scope_rebalance_title: "비중 맞추기",
  site_home_scope_title: "씨드북으로 하는 일",
  site_home_step_check_before: "정해 둔 기준을 지키기 어려웠다면",
  site_home_step_check_caption: "기준에서 벗어나면 기울고 ! 표시가 떠요",
  site_home_step_check_description: "비중이 한쪽으로 쏠리면 바로 알 수 있어요. 기준으로 돌아가려면 무엇을 얼마나 사고팔면 되는지도 계산해 보여 줘요.",
  site_home_step_check_garden_alt: "같은 크기의 나무 두 그루. 왼쪽은 똑바로 서 있고, 오른쪽은 기울어진 채 ! 표시가 떠 있다",
  site_home_step_check_title: "기준에서 벗어나면 알려 줘요",
  site_home_step_goal_before: "어떻게 모아야 할지 막막했다면",
  site_home_step_goal_caption: "포트폴리오마다 목표와 비중을 정해요",
  site_home_step_goal_description: "이루고 싶은 목표를 정하고, 거기까지 가는 동안 지킬 기준을 함께 정해요. 여러 계좌에 나뉜 자산도 한 화면에 모아 봐요.",
  site_home_step_goal_title: "목표와 기준부터 정해요",
  site_home_step_grow_before: "꾸준히 모아도 티가 나지 않았다면",
  site_home_step_grow_description: "목표에 다가간 만큼 씨앗이 새싹이 되고, 나무가 돼요.",
  site_home_step_grow_end: "목표를 이뤘을 때",
  site_home_step_grow_garden_alt: "같은 식물의 다섯 모습이 한 줄로 서 있다. 왼쪽 씨앗부터 새싹, 묘목, 나무, 열매 맺은 나무까지",
  site_home_step_grow_start: "목표를 정했을 때",
  site_home_step_grow_title: "목표에 가까워질수록 식물이 자라요",
  site_home_step_record_before: "목표를 이루고도 그냥 지나쳤다면",
  site_home_step_record_description: "목표를 이루면 그 순간을 기념하고, 하고 싶었던 일을 해 보세요.",
  site_home_step_record_title: "이룬 목표는 기록으로 남아요",
  site_home_steps_title: "목표를 이뤄 가는 네 걸음",
  site_legal_meta_title: "{title} - 씨드북",
  site_meta_app_description: "투자 계좌 · 포트폴리오 · 리밸런싱 관리 도구",
  site_meta_app_title: "씨드북 - 자산 관리",
});

/** 문구 — `m.<키>(매개변수)`. 지금 언어의 지금 문구(서버) → 사본 순으로 찾는다. */
export const m = {
  /** 연결된 포트폴리오의 종목만 더할 수 있어요. */
  accounts_add_holding_portfolio_only: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_add_holding_portfolio_only", inputs, options),
  /** 수량을 올바르게 입력해주세요. */
  accounts_add_holding_quantity_invalid: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_add_holding_quantity_invalid", inputs, options),
  /** 보유 수량 */
  accounts_add_holding_quantity_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_add_holding_quantity_label", inputs, options),
  /** 수량 입력 */
  accounts_add_holding_quantity_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_add_holding_quantity_title", inputs, options),
  /** 주 */
  accounts_add_holding_quantity_unit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_add_holding_quantity_unit", inputs, options),
  /** 추가하기 */
  accounts_add_holding_submit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_add_holding_submit", inputs, options),
  /** 종목 추가 */
  accounts_add_holding_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_add_holding_title", inputs, options),
  /** 종목 추가 */
  accounts_detail_add_holding: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_add_holding", inputs, options),
  /** 예수금·CMA·MMF 등 바로 쓸 수 있는 현금을 합친 금액이에요. */
  accounts_detail_cash_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_cash_description", inputs, options),
  /** 현금성 자산 */
  accounts_detail_cash_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_cash_label", inputs, options),
  /** PC에서 나눠 둔 현금 항목 {count}개가 하나로 합쳐져요. */
  accounts_detail_cash_merge_notice: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_cash_merge_notice", inputs, options),
  /** 수정 */
  accounts_detail_edit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_edit", inputs, options),
  /** 계좌 수정 */
  accounts_detail_edit_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_edit_label", inputs, options),
  /** {name} 수량 수정 */
  accounts_detail_holding_edit_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_holding_edit_label", inputs, options),
  /** 종목 */
  accounts_detail_holding_fallback_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_holding_fallback_name", inputs, options),
  /** {quantity}주 · {status} */
  accounts_detail_holding_line: (inputs: { quantity: CopyValue; status: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_holding_line", inputs, options),
  /** 시세 없음 */
  accounts_detail_holding_no_price: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_holding_no_price", inputs, options),
  /** 주당 {price}원 */
  accounts_detail_holding_price: (inputs: { price: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_holding_price", inputs, options),
  /** (미지정) */
  accounts_detail_holding_unnamed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_holding_unnamed", inputs, options),
  /** 종목 미선택 */
  accounts_detail_holding_unselected: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_holding_unselected", inputs, options),
  /** 보유 종목이 없어요. */
  accounts_detail_holdings_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_holdings_empty", inputs, options),
  /** {portfolio}에 연결된 계좌라 포트폴리오 종목만 더할 수 있고, 종목을 뺄 수는 없어요. */
  accounts_detail_holdings_locked: (inputs: { portfolio: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_holdings_locked", inputs, options),
  /** 보유 종목 정렬 */
  accounts_detail_holdings_sort_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_holdings_sort_title", inputs, options),
  /** {count}종목 · {value} */
  accounts_detail_holdings_summary: (inputs: { count: CopyValue; value: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_holdings_summary", inputs, options),
  /** 계좌를 찾을 수 없어요 */
  accounts_detail_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_not_found_title", inputs, options),
  /** 모두 기준 안이에요 */
  accounts_detail_portfolio_all_inside: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_portfolio_all_inside", inputs, options),
  /** 포트폴리오 만들기 */
  accounts_detail_portfolio_create: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_portfolio_create", inputs, options),
  /** 포트폴리오 연결하기 */
  accounts_detail_portfolio_link: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_portfolio_link", inputs, options),
  /** 기준 벗어남 {count}개 */
  accounts_detail_portfolio_outside: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_portfolio_outside", inputs, options),
  /** 시세 불러오는 중 */
  accounts_detail_prices_loading: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_prices_loading", inputs, options),
  /** 이 계좌에 지금까지 넣은 돈을 합친 금액이에요. */
  accounts_detail_principal_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_principal_description", inputs, options),
  /** 입력 */
  accounts_detail_principal_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_principal_empty", inputs, options),
  /** 투자원금을 넣으면 수익이 보여요 */
  accounts_detail_principal_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_principal_hint", inputs, options),
  /** 투자원금 */
  accounts_detail_principal_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_principal_label", inputs, options),
  /** {amount}원 */
  accounts_detail_principal_value: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_principal_value", inputs, options),
  /** 보유 종목 */
  accounts_detail_tab_holdings: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_tab_holdings", inputs, options),
  /** 포트폴리오 */
  accounts_detail_tab_portfolio: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_tab_portfolio", inputs, options),
  /** 기록 */
  accounts_detail_tab_records: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_tab_records", inputs, options),
  /** 계좌 */
  accounts_detail_title_fallback: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_detail_title_fallback", inputs, options),
  /** {amount}원 */
  accounts_detail_total_won: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_detail_total_won", inputs, options),
  /** 모자란 금액이에요 (마이너스, 미수) */
  accounts_edit_amount_negative: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_amount_negative", inputs, options),
  /** 삭제 */
  accounts_edit_delete: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_delete", inputs, options),
  /** 보유 종목, 현금, 기록이 모두 삭제됩니다. */
  accounts_edit_delete_confirm_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_delete_confirm_description", inputs, options),
  /** "{name}" 계좌를 삭제할까요? */
  accounts_edit_delete_confirm_title: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_edit_delete_confirm_title", inputs, options),
  /** "{name}" 종목을 삭제할까요? */
  accounts_edit_holding_delete_confirm_title: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_edit_holding_delete_confirm_title", inputs, options),
  /** 종목 */
  accounts_edit_holding_fallback_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_holding_fallback_name", inputs, options),
  /** 시세 정보 없음 */
  accounts_edit_holding_no_price: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_holding_no_price", inputs, options),
  /** 주당 {price}원 */
  accounts_edit_holding_price: (inputs: { price: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_edit_holding_price", inputs, options),
  /** 주당 {price}원 · 평가 {value} */
  accounts_edit_holding_price_with_value: (inputs: { price: CopyValue; value: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_edit_holding_price_with_value", inputs, options),
  /** 보유 수량 */
  accounts_edit_holding_quantity_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_holding_quantity_label", inputs, options),
  /** 주 */
  accounts_edit_holding_quantity_unit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_holding_quantity_unit", inputs, options),
  /** 계좌 이름 */
  accounts_edit_name_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_name_label", inputs, options),
  /** 계좌 이름 */
  accounts_edit_name_placeholder: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_name_placeholder", inputs, options),
  /** 저장 */
  accounts_edit_save: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_save", inputs, options),
  /** 계좌 수정 */
  accounts_edit_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_edit_title", inputs, options),
  /** 이름 오름차순 */
  accounts_holdings_sort_name_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_holdings_sort_name_asc", inputs, options),
  /** 이름 내림차순 */
  accounts_holdings_sort_name_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_holdings_sort_name_desc", inputs, options),
  /** 주당가 낮은 순 */
  accounts_holdings_sort_price_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_holdings_sort_price_asc", inputs, options),
  /** 주당가 높은 순 */
  accounts_holdings_sort_price_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_holdings_sort_price_desc", inputs, options),
  /** 평가액 낮은 순 */
  accounts_holdings_sort_value_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_holdings_sort_value_asc", inputs, options),
  /** 평가액 높은 순 */
  accounts_holdings_sort_value_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_holdings_sort_value_desc", inputs, options),
  /** 해외 투자 계좌 */
  accounts_kind_kr_foreign: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_kr_foreign", inputs, options),
  /** 일반 투자 계좌 */
  accounts_kind_kr_general: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_kr_general", inputs, options),
  /** IRP 계좌 */
  accounts_kind_kr_irp: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_kr_irp", inputs, options),
  /** ISA 계좌 */
  accounts_kind_kr_isa: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_kr_isa", inputs, options),
  /** 기타 계좌 */
  accounts_kind_kr_other: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_kr_other", inputs, options),
  /** 연금저축 계좌 */
  accounts_kind_kr_pension: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_kind_kr_pension", inputs, options),
  /** 투자 계좌 추가 */
  accounts_list_add: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_add", inputs, options),
  /** {count}개 계좌 */
  accounts_list_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_list_count", inputs, options),
  /** 첫 투자 계좌를 추가하고 자산의 성장을 추적해보세요. */
  accounts_list_empty_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_empty_description", inputs, options),
  /** 투자 계좌가 없어요 */
  accounts_list_empty_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_empty_title", inputs, options),
  /** {count}종목 */
  accounts_list_holdings_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_list_holdings_count", inputs, options),
  /** 보유 종목이 없습니다. */
  accounts_list_holdings_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_holdings_empty", inputs, options),
  /** {quantity}주 · {price} */
  accounts_list_holdings_line: (inputs: { quantity: CopyValue; price: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_list_holdings_line", inputs, options),
  /** 시세 없음 */
  accounts_list_holdings_no_price: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_holdings_no_price", inputs, options),
  /** 주당 {price}원 */
  accounts_list_holdings_price: (inputs: { price: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_list_holdings_price", inputs, options),
  /** 보유 종목 정렬 */
  accounts_list_holdings_sort_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_holdings_sort_title", inputs, options),
  /** 아직 기록이 없어요. */
  accounts_list_monthly_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_monthly_empty", inputs, options),
  /** 리밸런싱 진행 중 */
  accounts_list_row_in_progress: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_row_in_progress", inputs, options),
  /** 계좌 정렬 */
  accounts_list_sort_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_sort_title", inputs, options),
  /** 평가액 낮은 순 */
  accounts_list_sort_value_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_sort_value_asc", inputs, options),
  /** 평가액 높은 순 */
  accounts_list_sort_value_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_sort_value_desc", inputs, options),
  /** 계좌 */
  accounts_list_tab_accounts: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_tab_accounts", inputs, options),
  /** 종목 */
  accounts_list_tab_holdings: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_tab_holdings", inputs, options),
  /** 월별 내역 */
  accounts_list_tab_monthly: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_tab_monthly", inputs, options),
  /** 이름 없는 계좌 */
  accounts_list_unnamed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_list_unnamed", inputs, options),
  /** {year}년 {month}월 */
  accounts_monthly_month: (inputs: { year: CopyValue; month: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_monthly_month", inputs, options),
  /** 예수금·CMA·MMF 등 바로 쓸 수 있는 현금을 합쳐 적어 주세요. 비워 두면 0원으로 만들어요. */
  accounts_new_cash_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_cash_description", inputs, options),
  /** 계좌를 만들었어요 */
  accounts_new_created: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_created", inputs, options),
  /** {kind} {n} */
  accounts_new_default_name: (inputs: { kind: CopyValue; n: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_new_default_name", inputs, options),
  /** 수량은 다음 단계에서 적어요. */
  accounts_new_import_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_import_description", inputs, options),
  /** {count}종목 · {kind} */
  accounts_new_import_from_account_detail: (inputs: { count: CopyValue; kind: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_new_import_from_account_detail", inputs, options),
  /** 어느 계좌의 종목을 가져올까요? */
  accounts_new_import_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_import_title", inputs, options),
  /** 증권사에서 만든 계좌의 유형을 골라 주세요. */
  accounts_new_kind_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_kind_description", inputs, options),
  /** 그만두기 */
  accounts_new_leave_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_leave_confirm", inputs, options),
  /** 적은 내용은 저장되지 않아요. */
  accounts_new_leave_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_leave_description", inputs, options),
  /** 계좌 만들기를 그만둘까요? */
  accounts_new_leave_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_leave_title", inputs, options),
  /** 비워 두면 칸에 보이는 이름으로 만들어요. 나중에 바꿀 수 있어요. */
  accounts_new_name_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_name_description", inputs, options),
  /** 계좌 이름 */
  accounts_new_name_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_name_label", inputs, options),
  /** 비워 두면 0주로 만들어요. 나중에 계좌에서 바꿀 수 있어요. */
  accounts_new_quantity_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_quantity_description", inputs, options),
  /** {name} 수량 */
  accounts_new_quantity_input_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_new_quantity_input_label", inputs, options),
  /** 현금성 자산이 얼마인가요? */
  accounts_new_question_cash: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_question_cash", inputs, options),
  /** 어떤 계좌인가요? */
  accounts_new_question_kind: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_question_kind", inputs, options),
  /** 계좌 이름을 지어 주세요 */
  accounts_new_question_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_question_name", inputs, options),
  /** 몇 주씩 갖고 있나요? */
  accounts_new_question_quantity: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_question_quantity", inputs, options),
  /** 어떤 종목을 갖고 있나요? */
  accounts_new_question_stocks: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_question_stocks", inputs, options),
  /** 건너뛰기 */
  accounts_new_skip: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_skip", inputs, options),
  /** 직접 추가 */
  accounts_new_source_direct: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_source_direct", inputs, options),
  /** 종목을 넣는 방법 */
  accounts_new_source_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_source_label", inputs, options),
  /** 포트폴리오 */
  accounts_new_source_portfolio: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_source_portfolio", inputs, options),
  /** {count}종목 */
  accounts_new_source_portfolio_detail: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_new_source_portfolio_detail", inputs, options),
  /** 고른 포트폴리오에 연결돼요. */
  accounts_new_source_portfolio_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_source_portfolio_hint", inputs, options),
  /** 현금성 자산 */
  accounts_new_step_cash: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_step_cash", inputs, options),
  /** 유형 */
  accounts_new_step_kind: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_step_kind", inputs, options),
  /** {index}번째 단계 {name} */
  accounts_new_step_label: (inputs: { index: CopyValue; name: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_new_step_label", inputs, options),
  /** 이름 */
  accounts_new_step_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_step_name", inputs, options),
  /** 수량 */
  accounts_new_step_quantity: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_step_quantity", inputs, options),
  /** 종목 */
  accounts_new_step_stocks: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_step_stocks", inputs, options),
  /** 투자 계좌 만들기 단계 */
  accounts_new_steps_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_steps_label", inputs, options),
  /** 종목 추가 */
  accounts_new_stocks_add: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_stocks_add", inputs, options),
  /** 갖고 있는 종목을 골라 주세요. 수량은 다음 단계에서 적어요. */
  accounts_new_stocks_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_stocks_description", inputs, options),
  /** 아직 고른 종목이 없어요. */
  accounts_new_stocks_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_stocks_empty", inputs, options),
  /** 다른 계좌에서 가져오기 */
  accounts_new_stocks_import: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_stocks_import", inputs, options),
  /** {name} 빼기 */
  accounts_new_stocks_remove_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_new_stocks_remove_label", inputs, options),
  /** 계좌 만들기 */
  accounts_new_submit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_submit", inputs, options),
  /** 투자 계좌 만들기 */
  accounts_new_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_new_title", inputs, options),
  /** 목표 {amount} */
  accounts_overview_goal_amount: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_overview_goal_amount", inputs, options),
  /** 이룬 목표 */
  accounts_overview_goals_achieved: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_overview_goals_achieved", inputs, options),
  /** 진행 중인 목표 */
  accounts_overview_goals_current: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_overview_goals_current", inputs, options),
  /** 아직 목표가 없어요 */
  accounts_overview_goals_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_overview_goals_empty", inputs, options),
  /** 목표 */
  accounts_overview_tab_goals: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_overview_tab_goals", inputs, options),
  /** 한눈에 보기 */
  accounts_overview_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_overview_title", inputs, options),
  /** 계좌 추가 */
  accounts_records_account_added: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_account_added", inputs, options),
  /** 계좌 삭제 */
  accounts_records_account_removed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_account_removed", inputs, options),
  /** {name} {after} 추가 */
  accounts_records_cash_added: (inputs: { name: CopyValue; after: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_cash_added", inputs, options),
  /** {name} {before} → {after} */
  accounts_records_cash_changed: (inputs: { name: CopyValue; before: CopyValue; after: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_cash_changed", inputs, options),
  /** {name} {before} 삭제 */
  accounts_records_cash_removed: (inputs: { name: CopyValue; before: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_cash_removed", inputs, options),
  /** 일별 기록 */
  accounts_records_daily: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_daily", inputs, options),
  /** 아직 기록이 없어요. */
  accounts_records_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_empty", inputs, options),
  /** {name} {after}주 추가 */
  accounts_records_holding_added: (inputs: { name: CopyValue; after: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_holding_added", inputs, options),
  /** {name} {before}주 삭제 */
  accounts_records_holding_removed: (inputs: { name: CopyValue; before: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_holding_removed", inputs, options),
  /** 기록을 불러오지 못했어요. */
  accounts_records_load_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_records_load_failed", inputs, options),
  /** {date} 기준 */
  accounts_records_month_as_of: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_month_as_of", inputs, options),
  /** 이전 달보다 {change} */
  accounts_records_month_change: (inputs: { change: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_month_change", inputs, options),
  /** {portfolio}에 연결 */
  accounts_records_portfolio_linked: (inputs: { portfolio: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_portfolio_linked", inputs, options),
  /** {portfolio} 연결 해제 */
  accounts_records_portfolio_unlinked: (inputs: { portfolio: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_portfolio_unlinked", inputs, options),
  /** {name} {before}주 → {after}주 */
  accounts_records_quantity_changed: (inputs: { name: CopyValue; before: CopyValue; after: CopyValue }, options?: CopyOptions): string =>
    copyText("accounts_records_quantity_changed", inputs, options),
  /** 기본 순서 */
  accounts_sort_default: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_sort_default", inputs, options),
  /** 자산 */
  accounts_tab_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_tab_label", inputs, options),
  /** 아직 기록이 없어요. 하루에 한 줄씩 남아요. */
  accounts_total_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_total_empty", inputs, options),
  /** 기록 */
  accounts_total_tab_records: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_total_tab_records", inputs, options),
  /** 총 평가금액 */
  accounts_total_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("accounts_total_title", inputs, options),
  /** 앱 잠금 */
  common_app_lock_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_app_lock_label", inputs, options),
  /** 자산 정보를 보려면 잠금을 해제하세요 */
  common_app_lock_reason: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_app_lock_reason", inputs, options),
  /** 씨드북이 잠겨 있어요 */
  common_app_lock_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_app_lock_title", inputs, options),
  /** {kind, select, faceId {Face ID로 잠금 해제} touchId {Touch ID로 잠금 해제} fingerprint {지문으로 잠금 해제} biometric {생체 인증으로 잠금 해제} other {잠금 해제}} */
  common_app_lock_unlock: (inputs: { kind: string }, options?: CopyOptions): string =>
    copyText("common_app_lock_unlock", inputs, options),
  /** 씨드북 */
  common_app_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_app_name", inputs, options),
  /** 뒤로 */
  common_back: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_back", inputs, options),
  /** 베타 */
  common_beta_badge: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_beta_badge", inputs, options),
  /** 생체 인증 로그인을 켭니다 */
  common_biometric_enroll_reason: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_enroll_reason", inputs, options),
  /** 생체 인증 로그인 켜기 */
  common_biometric_enroll_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_enroll_title", inputs, options),
  /** 사용하기 */
  common_biometric_offer_enable: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_biometric_offer_enable", inputs, options),
  /** 다음부터 {kind, select, faceId {Face ID로} touchId {Touch ID로} fingerprint {지문으로} other {생체 인증으로}} 열까요? */
  common_biometric_offer_title: (inputs: { kind: string }, options?: CopyOptions): string =>
    copyText("common_biometric_offer_title", inputs, options),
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
  /** 예수금 */
  common_cash_label_default: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_cash_label_default", inputs, options),
  /** 지우기 */
  common_clear: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_clear", inputs, options),
  /** 닫기 */
  common_close: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_close", inputs, options),
  /** {metal, select, gold {금} silver {은} other {동}} 동전 ({rim, select, smooth {매끈} other {톱니}}) */
  common_coin_label: (inputs: { metal: string; rim: string }, options?: CopyOptions): string =>
    copyText("common_coin_label", inputs, options),
  /** 확인 */
  common_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_confirm", inputs, options),
  /** 동의하고 계속하기 */
  common_consent_agree: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_agree", inputs, options),
  /** 전체 동의 */
  common_consent_agree_all: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_agree_all", inputs, options),
  /** {title} 동의 (필수) */
  common_consent_agree_document: (inputs: { title: CopyValue }, options?: CopyOptions): string =>
    copyText("common_consent_agree_document", inputs, options),
  /** {date}부터 */
  common_consent_change_date: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("common_consent_change_date", inputs, options),
  /** 동의하지 않기 */
  common_consent_decline: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_decline", inputs, options),
  /** 가입 취소 */
  common_consent_decline_cancel_sign_up: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_decline_cancel_sign_up", inputs, options),
  /** 동의하기 전에는 서비스를 쓸 수 없어 로그아웃해요. 계정과 자산은 지우지 않아요. */
  common_consent_decline_existing: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_decline_existing", inputs, options),
  /** 나가기 */
  common_consent_decline_leave: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_decline_leave", inputs, options),
  /** 가입을 멈추고 방금 만든 계정을 지워요. 이 기기에 있던 자산은 지우지 않아요. */
  common_consent_decline_new_sign_up: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_decline_new_sign_up", inputs, options),
  /** 동의하지 않을까요? */
  common_consent_decline_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_decline_title", inputs, options),
  /** 회원 탈퇴 */
  common_consent_delete_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_delete_account", inputs, options),
  /** 씨드북을 이용하려면 아래 내용에 동의해야 해요. */
  common_consent_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_description", inputs, options),
  /** 바뀐 내용을 확인하고 동의해야 씨드북을 계속 이용할 수 있어요. */
  common_consent_description_revised: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_description_revised", inputs, options),
  /** 약관에 동의해 주세요 */
  common_consent_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_title", inputs, options),
  /** 약관이 바뀌었어요 */
  common_consent_title_revised: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_title_revised", inputs, options),
  /** 보기 */
  common_consent_view_document: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_consent_view_document", inputs, options),
  /** {title} 보기 */
  common_consent_view_document_label: (inputs: { title: CopyValue }, options?: CopyOptions): string =>
    copyText("common_consent_view_document_label", inputs, options),
  /** 데이터를 불러오는 중... */
  common_data_loading: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_data_loading", inputs, options),
  /** {year}년 {month}월 {day}일 */
  common_date_full: (inputs: { year: CopyValue; month: CopyValue; day: CopyValue }, options?: CopyOptions): string =>
    copyText("common_date_full", inputs, options),
  /** 삭제 */
  common_delete: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_delete", inputs, options),
  /** 돌아가기 */
  common_go_back: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_go_back", inputs, options),
  /** (미지정) */
  common_holding_unnamed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_holding_unnamed", inputs, options),
  /** 나중에 */
  common_later: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_later", inputs, options),
  /** {date}부터 바뀌어요. */
  common_legal_changes_from: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("common_legal_changes_from", inputs, options),
  /** 시행일 {date} */
  common_legal_effective_date: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("common_legal_effective_date", inputs, options),
  /** 버전 기록 */
  common_legal_history: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_history", inputs, options),
  /** (현재) */
  common_legal_history_current_mark: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_history_current_mark", inputs, options),
  /** {date} 시행 */
  common_legal_history_effective: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("common_legal_history_effective", inputs, options),
  /** (예정) */
  common_legal_history_upcoming_mark: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_history_upcoming_mark", inputs, options),
  /** 문서를 불러오지 못했어요. */
  common_legal_load_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_load_failed", inputs, options),
  /** 문서를 불러오는 중 */
  common_legal_loading: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_loading", inputs, options),
  /** (지난 버전) */
  common_legal_past_mark: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_past_mark", inputs, options),
  /** 개인정보처리방침 */
  common_legal_privacy_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_privacy_title", inputs, options),
  /** 이용약관 */
  common_legal_terms_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_terms_title", inputs, options),
  /** (시행 예정) */
  common_legal_upcoming_mark: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_legal_upcoming_mark", inputs, options),
  /** 바뀌는 내용: {summary} */
  common_legal_upcoming_summary: (inputs: { summary: CopyValue }, options?: CopyOptions): string =>
    copyText("common_legal_upcoming_summary", inputs, options),
  /** 지금 시행 중인 {title} 보기 */
  common_legal_view_current: (inputs: { title: CopyValue }, options?: CopyOptions): string =>
    copyText("common_legal_view_current", inputs, options),
  /** 바뀌는 {title} 보기 */
  common_legal_view_next: (inputs: { title: CopyValue }, options?: CopyOptions): string =>
    copyText("common_legal_view_next", inputs, options),
  /** Apple로 로그인 */
  common_login_apple: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_login_apple", inputs, options),
  /** {kind, select, faceId {Face ID로} touchId {Touch ID로} fingerprint {지문으로} other {생체 인증으로}} 로그인 */
  common_login_biometric: (inputs: { kind: string }, options?: CopyOptions): string =>
    copyText("common_login_biometric", inputs, options),
  /** 로그인 상태를 확인하는 중... */
  common_login_checking: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_login_checking", inputs, options),
  /** 카카오 로그인 */
  common_login_kakao: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_login_kakao", inputs, options),
  /** 최근에 {provider, select, kakao {카카오로} other {Apple로}} 로그인했어요 */
  common_login_last_method: (inputs: { provider: string }, options?: CopyOptions): string =>
    copyText("common_login_last_method", inputs, options),
  /** 이름·이메일·아이디 등 타 서비스의 정보는 활용하지 않아요. */
  common_login_privacy: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_login_privacy", inputs, options),
  /** 씨드북 로그인 */
  common_login_screen_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_login_screen_label", inputs, options),
  /** 목표를 세우고 달성하며 */
  common_login_tagline_first: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_login_tagline_first", inputs, options),
  /** 자산을 키워봐요 */
  common_login_tagline_second: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_login_tagline_second", inputs, options),
  /** 초기화 */
  common_money_clear: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_money_clear", inputs, options),
  /** 금액 */
  common_money_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_money_label", inputs, options),
  /** 원 */
  common_money_unit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_money_unit", inputs, options),
  /** 만원 */
  common_money_unit_manwon: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_money_unit_manwon", inputs, options),
  /** 다음 */
  common_next: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_next", inputs, options),
  /** 삭제되었거나 잘못된 링크일 수 있습니다. */
  common_not_found_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_not_found_description", inputs, options),
  /** 가입 단계를 확인하는 중... */
  common_onboarding_checking: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_onboarding_checking", inputs, options),
  /** {max}자까지 */
  common_onboarding_nickname_max: (inputs: { max: CopyValue }, options?: CopyOptions): string =>
    copyText("common_onboarding_nickname_max", inputs, options),
  /** 다른 닉네임 추천 */
  common_onboarding_nickname_reroll: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_onboarding_nickname_reroll", inputs, options),
  /** 어떻게 불러 드릴까요? */
  common_onboarding_nickname_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_onboarding_nickname_title", inputs, options),
  /** 프로필 미리보기 */
  common_onboarding_profile_preview: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_onboarding_profile_preview", inputs, options),
  /** {day} 종가 기준 */
  common_price_as_of_close: (inputs: { day: CopyValue }, options?: CopyOptions): string =>
    copyText("common_price_as_of_close", inputs, options),
  /** {day} {time} 기준 */
  common_price_as_of_realtime: (inputs: { day: CopyValue; time: CopyValue }, options?: CopyOptions): string =>
    copyText("common_price_as_of_realtime", inputs, options),
  /** {date} ({weekday}) */
  common_price_day: (inputs: { date: CopyValue; weekday: CopyValue }, options?: CopyOptions): string =>
    copyText("common_price_day", inputs, options),
  /** 일부 종목은 이전 시세로 계산했어요 */
  common_price_lagging: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_price_lagging", inputs, options),
  /** 오늘 */
  common_price_today: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_price_today", inputs, options),
  /** 실명이 아니어도 괜찮아요 · {max}자까지 */
  common_profile_nickname_hint: (inputs: { max: CopyValue }, options?: CopyOptions): string =>
    copyText("common_profile_nickname_hint", inputs, options),
  /** 닉네임 */
  common_profile_nickname_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_profile_nickname_label", inputs, options),
  /** 닉네임 */
  common_profile_nickname_placeholder: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_profile_nickname_placeholder", inputs, options),
  /** 다른 모양 */
  common_profile_reroll_coin: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_profile_reroll_coin", inputs, options),
  /** 다시 뽑기 */
  common_profile_reroll_nickname: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_profile_reroll_nickname", inputs, options),
  /** 씨드북에서는 이름과 사진 대신 동전 프로필과 닉네임을 써요. 언제든 프로필에서 바꿀 수 있어요. */
  common_profile_setup_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_profile_setup_description", inputs, options),
  /** 프로필과 닉네임을 정해 주세요 */
  common_profile_setup_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_profile_setup_title", inputs, options),
  /** 다시 시도 */
  common_retry: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_retry", inputs, options),
  /** 저장 */
  common_save: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_save", inputs, options),
  /** 검색 */
  common_search: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_search", inputs, options),
  /** 시작하기 */
  common_start: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_start", inputs, options),
  /** {market} · {ticker} · 이미 추가됨 */
  common_stock_search_added: (inputs: { market: CopyValue; ticker: CopyValue }, options?: CopyOptions): string =>
    copyText("common_stock_search_added", inputs, options),
  /** 검색 결과 없음 */
  common_stock_search_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_stock_search_empty", inputs, options),
  /** 검색에 실패했습니다 */
  common_stock_search_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_stock_search_failed", inputs, options),
  /** 종목명이나 종목코드를 입력해주세요 */
  common_stock_search_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_stock_search_hint", inputs, options),
  /** 검색 중... */
  common_stock_search_loading: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_stock_search_loading", inputs, options),
  /** 종목명 / 종목코드 */
  common_stock_search_placeholder: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_stock_search_placeholder", inputs, options),
  /** 종목 검색 */
  common_stock_search_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_stock_search_title", inputs, options),
  /** 저장 방식을 확인하는 중... */
  common_storage_choice_checking: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_checking", inputs, options),
  /** 앱을 열지 않아도 평일마다 계좌 금액을 기록해요 */
  common_storage_choice_cloud_daily_record: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_cloud_daily_record", inputs, options),
  /** 기기를 바꾸거나 앱을 지워도 남아요 */
  common_storage_choice_cloud_moving: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_cloud_moving", inputs, options),
  /** 목표를 이루거나 비중이 기준을 벗어나면 알림을 보내요 */
  common_storage_choice_cloud_notifications: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_cloud_notifications", inputs, options),
  /** 내 다른 기기에서도 볼 수 있어요 */
  common_storage_choice_cloud_other_devices: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_cloud_other_devices", inputs, options),
  /** 자산 정보가 씨드북 서버에 저장돼요 */
  common_storage_choice_cloud_server: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_cloud_server", inputs, options),
  /** 클라우드에 저장 */
  common_storage_choice_cloud_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_cloud_title", inputs, options),
  /** 지금 방식 */
  common_storage_choice_current: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_current", inputs, options),
  /** 지금 방식을 그대로 쓰거나 바꿀 수 있어요. 나중에 설정에서도 바꿀 수 있어요. */
  common_storage_choice_description_existing: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_description_existing", inputs, options),
  /** 저장 방식은 언제든 설정에서 바꿀 수 있어요. */
  common_storage_choice_description_new: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_description_new", inputs, options),
  /** 저장 방식 */
  common_storage_choice_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_label", inputs, options),
  /** 기기를 이동하면 직접 자산 파일을 옮겨야 해요 */
  common_storage_choice_local_moving: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_local_moving", inputs, options),
  /** 내 다른 기기에서는 볼 수 없어요 */
  common_storage_choice_local_other_devices: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_local_other_devices", inputs, options),
  /** 자산 정보가 이 기기 밖으로 나가지 않아요 */
  common_storage_choice_local_private: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_local_private", inputs, options),
  /** 이 기기에만 저장 */
  common_storage_choice_local_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_local_title", inputs, options),
  /** 저장 방식을 확인해 주세요 */
  common_storage_choice_title_existing: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_title_existing", inputs, options),
  /** 어디에 저장할까요? */
  common_storage_choice_title_new: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_title_new", inputs, options),
  /** 이 기기의 데이터를 클라우드에 올려 합쳐요. 지워지는 항목은 없고, 같은 항목은 이 기기의 내용으로 맞춰요. */
  common_storage_choice_to_cloud: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_to_cloud", inputs, options),
  /** 클라우드 데이터를 이 기기로 받아 합쳐요. 지워지는 항목은 없고, 같은 항목은 이 기기의 내용을 유지해요. 다른 기기도 각자 저장해요. */
  common_storage_choice_to_local: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_storage_choice_to_local", inputs, options),
  /** 주 메뉴 */
  common_tab_bar_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_tab_bar_label", inputs, options),
  /** 0원 */
  common_zero_won: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("common_zero_won", inputs, options),
  /** 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요. */
  error_action_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_action_failed", inputs, options),
  /** 이 기기에 저장한 데이터를 여는 중에 문제가 생겼어요. 입력한 내용이 사라지지 않게 앱을 잠시 멈췄어요. 다시 시도해 주세요. */
  error_device_storage_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_device_storage_description", inputs, options),
  /** 데이터를 열지 못했어요 */
  error_device_storage_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_device_storage_title", inputs, options),
  /** 연결을 해제한 로그인 수단이에요. 계정에 연결해 둔 다른 수단으로 로그인해 주세요. */
  error_login_account_not_linked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_login_account_not_linked", inputs, options),
  /** 생체 인증 로그인이 해제됐어요. 로그인한 뒤 다시 등록해주세요. */
  error_login_biometric_invalidated: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_login_biometric_invalidated", inputs, options),
  /** 지금은 {kind, select, faceId {Face ID} touchId {Touch ID} fingerprint {지문} other {생체 인증}}을 쓸 수 없어요. 다른 방법으로 로그인해 주세요. */
  error_login_biometric_unavailable: (inputs: { kind: string }, options?: CopyOptions): string =>
    copyText("error_login_biometric_unavailable", inputs, options),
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
  /** 저장하지 못했어요. 잠시 후 다시 시도해 주세요. */
  error_save_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_save_failed", inputs, options),
  /** 화면을 그리는 중에 문제가 생겼어요. 저장한 데이터는 그대로 남아 있어요. 다시 시도해 주세요. */
  error_screen_crashed_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_screen_crashed_description", inputs, options),
  /** 화면을 보여 주지 못했어요 */
  error_screen_crashed_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_screen_crashed_title", inputs, options),
  /** 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요. */
  error_server_unreachable: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_server_unreachable", inputs, options),
  /** 알 수 없는 오류 */
  error_unknown: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_unknown", inputs, options),
  /** 스토어에서 업데이트 */
  error_update_required_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_update_required_action", inputs, options),
  /** 지금 버전은 더 이상 쓸 수 없어요. 최신 버전으로 업데이트해 주세요. 기기에 저장한 데이터는 그대로 남아 있어요. */
  error_update_required_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_update_required_description", inputs, options),
  /** 앱을 업데이트해야 계속 쓸 수 있어요 */
  error_update_required_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("error_update_required_title", inputs, options),
  /** 계좌·포트폴리오 기록 다운로드 실패: {status} */
  error_value_records_download_failed: (inputs: { status: CopyValue }, options?: CopyOptions): string =>
    copyText("error_value_records_download_failed", inputs, options),
  /** 계좌·포트폴리오 기록 업로드 실패: {status} */
  error_value_records_upload_failed: (inputs: { status: CopyValue }, options?: CopyOptions): string =>
    copyText("error_value_records_upload_failed", inputs, options),
  /** {name} 자세히 보기 */
  home_garden_detail_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("home_garden_detail_label", inputs, options),
  /** 아직 화분이 없어요 */
  home_garden_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_empty", inputs, options),
  /** 포트폴리오 만들기 */
  home_garden_first_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_first_action", inputs, options),
  /** 첫 포트폴리오를 만들어 보세요 */
  home_garden_first_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_first_title", inputs, options),
  /** 진행 중인 목표 {count}개 */
  home_garden_goal_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("home_garden_goal_count", inputs, options),
  /** {amount} 모으기 */
  home_garden_goal_title_amount: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("home_garden_goal_title_amount", inputs, options),
  /** 🎉 식물이 {stage}{particle, select, ro {로} euro {으로} other {(으)로}} 자랐어요 */
  home_garden_grown: (inputs: { stage: CopyValue; particle: string }, options?: CopyOptions): string =>
    copyText("home_garden_grown", inputs, options),
  /** 🎉 {name} 식물이 {stage}{particle, select, ro {로} euro {으로} other {(으)로}} 자랐어요 */
  home_garden_grown_named: (inputs: { name: CopyValue; stage: CopyValue; particle: string }, options?: CopyOptions): string =>
    copyText("home_garden_grown_named", inputs, options),
  /** 목표를 정하지 않은 포트폴리오 */
  home_garden_no_goal_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_no_goal_title", inputs, options),
  /** {name} 목표 도달 */
  home_garden_row_goal_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("home_garden_row_goal_label", inputs, options),
  /** {name} 목표 보기 */
  home_garden_row_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("home_garden_row_label", inputs, options),
  /** 목표 정하기 */
  home_garden_set_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_set_goal", inputs, options),
  /** {name} 목표 정하기 */
  home_garden_set_goal_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("home_garden_set_goal_label", inputs, options),
  /** 목록 줄이기 */
  home_garden_sheet_collapse: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_sheet_collapse", inputs, options),
  /** 목록 펼치기 */
  home_garden_sheet_expand: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_sheet_expand", inputs, options),
  /** 정원 목록 */
  home_garden_sheet_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_sheet_label", inputs, options),
  /** 총 평가금액 */
  home_garden_total_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_total_label", inputs, options),
  /** 총 평가금액 자세히 보기 */
  home_garden_total_open: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_total_open", inputs, options),
  /** 이름 없는 포트폴리오 */
  home_garden_unnamed_portfolio: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_unnamed_portfolio", inputs, options),
  /** 이 기기에서는 3D 를 그릴 수 없어요 */
  home_garden_webgl_unavailable: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_webgl_unavailable", inputs, options),
  /** 0원 */
  home_garden_zero_won: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_garden_zero_won", inputs, options),
  /** {date}부터 */
  home_legal_notice_from: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("home_legal_notice_from", inputs, options),
  /** {date}부터 · {summary} */
  home_legal_notice_from_summary: (inputs: { date: CopyValue; summary: CopyValue }, options?: CopyOptions): string =>
    copyText("home_legal_notice_from_summary", inputs, options),
  /** 자세히 보기 */
  home_legal_notice_more: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_legal_notice_more", inputs, options),
  /** {title}{particle, select, i {이} other {가}} 바뀌어요 */
  home_legal_notice_title: (inputs: { title: CopyValue; particle: string }, options?: CopyOptions): string =>
    copyText("home_legal_notice_title", inputs, options),
  /** 알림 */
  home_notifications_bell: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_bell", inputs, options),
  /** 알림, 읽지 않은 알림 {count}개 */
  home_notifications_bell_unread: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("home_notifications_bell_unread", inputs, options),
  /** 알림 지우기 */
  home_notifications_delete_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_delete_title", inputs, options),
  /** 목표에 닿거나 포트폴리오가 기준을 벗어나면 여기에 모여요. */
  home_notifications_empty_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_empty_description", inputs, options),
  /** 새 소식이 있으면 여기에 모여요. */
  home_notifications_empty_description_local: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_empty_description_local", inputs, options),
  /** 아직 받은 알림이 없어요 */
  home_notifications_empty_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_empty_title", inputs, options),
  /** 모두 지우기 */
  home_notifications_hide_all: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_hide_all", inputs, options),
  /** 지운 알림은 다시 볼 수 없어요. 새로 오는 알림은 그대로 받아요. */
  home_notifications_hide_all_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_hide_all_description", inputs, options),
  /** 알림을 모두 지울까요? */
  home_notifications_hide_all_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_hide_all_title", inputs, options),
  /** 지우기 */
  home_notifications_hide_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_hide_confirm", inputs, options),
  /** {count}개 지우기 */
  home_notifications_hide_selected: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("home_notifications_hide_selected", inputs, options),
  /** 기준 벗어남 */
  home_notifications_kind_drift: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_kind_drift", inputs, options),
  /** 목표 도달 */
  home_notifications_kind_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_kind_goal", inputs, options),
  /** 공지 */
  home_notifications_kind_notice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_kind_notice", inputs, options),
  /** 리밸런싱 */
  home_notifications_kind_rebalancing: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_kind_rebalancing", inputs, options),
  /** 알림을 불러오지 못했어요. */
  home_notifications_load_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_load_failed", inputs, options),
  /** 알림을 더 불러오지 못했어요. */
  home_notifications_load_more_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_load_more_failed", inputs, options),
  /** 목표·포트폴리오·리밸런싱 알림은 클라우드에 저장할 때 받을 수 있어요. 공지는 여기에서 볼 수 있어요. */
  home_notifications_local_assets_notice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_local_assets_notice", inputs, options),
  /** 모두 읽음 */
  home_notifications_mark_all_read: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_mark_all_read", inputs, options),
  /** 자세히 보기 */
  home_notifications_notice_open_link: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_notice_open_link", inputs, options),
  /** 다시 불러오기 */
  home_notifications_reload: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_reload", inputs, options),
  /** 이전 알림 */
  home_notifications_section_earlier: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_section_earlier", inputs, options),
  /** 오늘 */
  home_notifications_section_today: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_section_today", inputs, options),
  /** 지난 7일 */
  home_notifications_section_week: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_section_week", inputs, options),
  /** 어제 */
  home_notifications_section_yesterday: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_section_yesterday", inputs, options),
  /** 알림 설정 */
  home_notifications_settings: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_settings", inputs, options),
  /** {month}월 {day}일 */
  home_notifications_time_date: (inputs: { month: CopyValue; day: CopyValue }, options?: CopyOptions): string =>
    copyText("home_notifications_time_date", inputs, options),
  /** {days}일 전 */
  home_notifications_time_days: (inputs: { days: CopyValue }, options?: CopyOptions): string =>
    copyText("home_notifications_time_days", inputs, options),
  /** {hours}시간 전 */
  home_notifications_time_hours: (inputs: { hours: CopyValue }, options?: CopyOptions): string =>
    copyText("home_notifications_time_hours", inputs, options),
  /** {minutes}분 전 */
  home_notifications_time_minutes: (inputs: { minutes: CopyValue }, options?: CopyOptions): string =>
    copyText("home_notifications_time_minutes", inputs, options),
  /** 방금 */
  home_notifications_time_now: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_time_now", inputs, options),
  /** 알림 */
  home_notifications_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_title", inputs, options),
  /** 읽지 않음 */
  home_notifications_unread: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_notifications_unread", inputs, options),
  /** {account} · 매매 {total}건을 모두 체결했어요 */
  home_rebalancing_all_filled: (inputs: { account: CopyValue; total: CopyValue }, options?: CopyOptions): string =>
    copyText("home_rebalancing_all_filled", inputs, options),
  /** 리밸런싱 {count}건, 완료만 남았어요 */
  home_rebalancing_many_ready_title: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("home_rebalancing_many_ready_title", inputs, options),
  /** 진행 중인 리밸런싱 {count}건 이어가기 */
  home_rebalancing_many_resume_title: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("home_rebalancing_many_resume_title", inputs, options),
  /** {names} · {count}건은 완료만 남았어요 */
  home_rebalancing_many_some_ready: (inputs: { names: CopyValue; count: CopyValue }, options?: CopyOptions): string =>
    copyText("home_rebalancing_many_some_ready", inputs, options),
  /** {account} · 매매 {total}건 중 {done}건 체결 */
  home_rebalancing_progress: (inputs: { account: CopyValue; total: CopyValue; done: CopyValue }, options?: CopyOptions): string =>
    copyText("home_rebalancing_progress", inputs, options),
  /** {account} · 매매 {total}건 중 {done}건 체결, {ordered}건 주문 중 */
  home_rebalancing_progress_ordered: (inputs: { account: CopyValue; total: CopyValue; done: CopyValue; ordered: CopyValue }, options?: CopyOptions): string =>
    copyText("home_rebalancing_progress_ordered", inputs, options),
  /** 리밸런싱 완료만 남았어요 */
  home_rebalancing_ready_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_rebalancing_ready_title", inputs, options),
  /** 진행 중인 리밸런싱 이어가기 */
  home_rebalancing_resume_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_rebalancing_resume_title", inputs, options),
  /** 이름 없는 계좌 */
  home_rebalancing_unnamed_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_rebalancing_unnamed_account", inputs, options),
  /** 저장 위치에서 확인해 주세요 */
  home_sync_problem_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_sync_problem_description", inputs, options),
  /** 일부 변경을 저장하지 못했어요 */
  home_sync_problem_quarantine: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_sync_problem_quarantine", inputs, options),
  /** 며칠째 동기화되지 않았어요 */
  home_sync_problem_stale: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_sync_problem_stale", inputs, options),
  /** 업데이트하면 동기화가 다시 켜져요 */
  home_sync_problem_update_required: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_sync_problem_update_required", inputs, options),
  /** 홈 */
  home_tab_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("home_tab_label", inputs, options),
  /** 알림 받기 */
  notify_ask_allow: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_ask_allow", inputs, options),
  /** 기준을 벗어난 날 장이 끝나면 알려 드려요. */
  notify_ask_drift_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_ask_drift_description", inputs, options),
  /** 포트폴리오가 기준을 벗어나면 알려 드릴까요? */
  notify_ask_drift_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_ask_drift_title", inputs, options),
  /** 평가금액이 정한 목표에 닿으면 장 마감 뒤 종가로 계산해서 알려 드려요. 설정에서 언제든 바꿀 수 있어요. */
  notify_ask_goal_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_ask_goal_description", inputs, options),
  /** 목표에 닿으면 알려 드릴까요? */
  notify_ask_goal_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_ask_goal_title", inputs, options),
  /** 리밸런싱을 시작하고 {days}일이 지나도 할 일이 남아 있으면 알려 드려요. 설정에서 언제든 바꿀 수 있어요. */
  notify_ask_rebalancing_description: (inputs: { days: CopyValue }, options?: CopyOptions): string =>
    copyText("notify_ask_rebalancing_description", inputs, options),
  /** 할 일이 남으면 알려 드릴까요? */
  notify_ask_rebalancing_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_ask_rebalancing_title", inputs, options),
  /** 매일 */
  notify_repeat_daily: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_repeat_daily", inputs, options),
  /** {days}일마다 */
  notify_repeat_every_days: (inputs: { days: CopyValue }, options?: CopyOptions): string =>
    copyText("notify_repeat_every_days", inputs, options),
  /** 반복 안 함 */
  notify_repeat_once: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("notify_repeat_once", inputs, options),
  /** 추가하기 */
  portfolios_allocation_add_submit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_add_submit", inputs, options),
  /** 같은 종목이 두 번 이상 추가되었습니다. */
  portfolios_allocation_check_duplicate: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_check_duplicate", inputs, options),
  /** 종목이 선택되지 않은 행이 있습니다. */
  portfolios_allocation_check_missing: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_check_missing", inputs, options),
  /** 비중은 0% 이상이어야 합니다. */
  portfolios_allocation_check_negative: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_check_negative", inputs, options),
  /** 비중 합이 100% 입니다. */
  portfolios_allocation_check_ok: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_check_ok", inputs, options),
  /** 합계가 {total}% 입니다. {max}% 이하로 맞춰주세요. */
  portfolios_allocation_check_over: (inputs: { total: CopyValue; max: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_allocation_check_over", inputs, options),
  /** 미배정 {remaining}% 가 남아 있습니다. */
  portfolios_allocation_check_under: (inputs: { remaining: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_allocation_check_under", inputs, options),
  /** 목표 비중 */
  portfolios_allocation_percent_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_percent_label", inputs, options),
  /** 남은 비중 {percent}% */
  portfolios_allocation_remaining: (inputs: { percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_allocation_remaining", inputs, options),
  /** 종목 추가 */
  portfolios_allocation_search_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_search_title", inputs, options),
  /** 목표 비중 */
  portfolios_allocation_sheet_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_allocation_sheet_title", inputs, options),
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
  /** 수정 */
  portfolios_detail_edit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_edit", inputs, options),
  /** 포트폴리오 수정 */
  portfolios_detail_edit_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_edit_label", inputs, options),
  /** 연결된 계좌가 없어요. 계좌 탭에서 연결하세요. */
  portfolios_detail_no_linked_account_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_no_linked_account_hint", inputs, options),
  /** 포트폴리오를 찾을 수 없어요 */
  portfolios_detail_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_not_found_title", inputs, options),
  /** 지난 목표 보기 */
  portfolios_detail_past_goals: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_past_goals", inputs, options),
  /** 식물 크게 보기 */
  portfolios_detail_plant_3d_toggle: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_3d_toggle", inputs, options),
  /** 다음 목표 정하기 */
  portfolios_detail_plant_action_harvest: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_action_harvest", inputs, options),
  /** 목표 정하기 */
  portfolios_detail_plant_action_set_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_action_set_goal", inputs, options),
  /** 식물 목표 도달 */
  portfolios_detail_plant_goal_bar_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_goal_bar_label", inputs, options),
  /** +{amount} 더 모으기 */
  portfolios_detail_plant_increase_amount: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_increase_amount", inputs, options),
  /** +{percent}% 더 모으기 */
  portfolios_detail_plant_increase_percent: (inputs: { percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_increase_percent", inputs, options),
  /** {target} {amount} 남았어요 */
  portfolios_detail_plant_remaining: (inputs: { target: CopyValue; amount: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_remaining", inputs, options),
  /** 1만원 미만 */
  portfolios_detail_plant_remaining_under_unit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_remaining_under_unit", inputs, options),
  /** 목표를 달성했어요 */
  portfolios_detail_plant_ripe: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_ripe", inputs, options),
  /** 이제 "{wish}" 해 보세요 */
  portfolios_detail_plant_ripe_wish: (inputs: { wish: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_ripe_wish", inputs, options),
  /** 목표까지 */
  portfolios_detail_plant_to_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_to_goal", inputs, options),
  /** 다음 단계 {amount}까지 */
  portfolios_detail_plant_to_next_stage: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_to_next_stage", inputs, options),
  /** 다음 단계까지 */
  portfolios_detail_plant_to_next_stage_short: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_plant_to_next_stage_short", inputs, options),
  /** 투자원금 {amount}원 · 계좌 {count}개 */
  portfolios_detail_principal_line: (inputs: { amount: CopyValue; count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_principal_line", inputs, options),
  /** 비중 ±{threshold}%p */
  portfolios_detail_rule_absolute_short: (inputs: { threshold: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_absolute_short", inputs, options),
  /** 모든 계좌가 기준에 맞아요. */
  portfolios_detail_rule_all_within: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_all_within", inputs, options),
  /** 비중 {target} → {condition} 기준 벗어남 */
  portfolios_detail_rule_example_any: (inputs: { target: CopyValue; condition: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_example_any", inputs, options),
  /** 조금만 달라도 */
  portfolios_detail_rule_example_any_condition: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_example_any_condition", inputs, options),
  /** 비중 {target} → {range} 밖이면 기준 벗어남 */
  portfolios_detail_rule_example_range: (inputs: { target: CopyValue; range: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_rule_example_range", inputs, options),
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
  /** 목표 중지 */
  portfolios_detail_stop_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stop_goal", inputs, options),
  /** 중지하기 */
  portfolios_detail_stop_goal_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stop_goal_confirm", inputs, options),
  /** 지금 목표는 지난 목표에 남고, 식물은 빈 화분으로 돌아가요. 새 목표를 다시 정할 수 있어요. */
  portfolios_detail_stop_goal_confirm_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stop_goal_confirm_description", inputs, options),
  /** 목표를 중지할까요? */
  portfolios_detail_stop_goal_confirm_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_stop_goal_confirm_title", inputs, options),
  /** 계좌 {count} */
  portfolios_detail_tab_accounts: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_accounts", inputs, options),
  /** 목표 */
  portfolios_detail_tab_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_goal", inputs, options),
  /** 기록 */
  portfolios_detail_tab_records: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_records", inputs, options),
  /** 종목 {count} */
  portfolios_detail_tab_stocks: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_tab_stocks", inputs, options),
  /** 포트폴리오 */
  portfolios_detail_title_fallback: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_detail_title_fallback", inputs, options),
  /** {amount}원 */
  portfolios_detail_total_won: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_detail_total_won", inputs, options),
  /** 똑같은 폭으로 */
  portfolios_drift_mode_absolute: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_drift_mode_absolute", inputs, options),
  /** 목표에 비례해서 */
  portfolios_drift_mode_relative: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_drift_mode_relative", inputs, options),
  /** 비중에서 {threshold}%p 넘게 */
  portfolios_drift_rule_absolute: (inputs: { threshold: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_drift_rule_absolute", inputs, options),
  /** 비중의 {threshold}% 넘게 */
  portfolios_drift_rule_relative: (inputs: { threshold: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_drift_rule_relative", inputs, options),
  /** 벗어남을 재는 방식 */
  portfolios_drift_sheet_mode_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_drift_sheet_mode_label", inputs, options),
  /** 이 포트폴리오 비중 알림 받기 */
  portfolios_drift_sheet_notify: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_drift_sheet_notify", inputs, options),
  /** 저장 */
  portfolios_drift_sheet_save: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_drift_sheet_save", inputs, options),
  /** 벗어남 기준 */
  portfolios_drift_sheet_threshold_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_drift_sheet_threshold_label", inputs, options),
  /** 기준 정하기 */
  portfolios_drift_sheet_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_drift_sheet_title", inputs, options),
  /** 주문가능금액 */
  portfolios_gap_cash_row: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_gap_cash_row", inputs, options),
  /** 목표 금액 */
  portfolios_goal_amount: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_amount", inputs, options),
  /** 목표 지우기 */
  portfolios_goal_edit_delete: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_edit_delete", inputs, options),
  /** 목표에 가까워질수록 자라요. 처음엔 빨리, 목표에 가까울수록 천천히 자라고, 포트폴리오가 기준 안이어야 자라요. */
  portfolios_goal_edit_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_edit_description", inputs, options),
  /** 저장 */
  portfolios_goal_edit_save: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_edit_save", inputs, options),
  /** 목표 금액을 1만원 이상으로 입력해 주세요 */
  portfolios_goal_error_invalid: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_error_invalid", inputs, options),
  /** 얼마나 더 모을지 적어 주세요 */
  portfolios_goal_error_no_increase: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_error_no_increase", inputs, options),
  /** 지금 평가금액보다 큰 금액을 적어 주세요 */
  portfolios_goal_error_not_above_value: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_error_not_above_value", inputs, options),
  /** {max}%까지 정할 수 있어요. */
  portfolios_goal_error_percent_too_high: (inputs: { max: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_goal_error_percent_too_high", inputs, options),
  /** 시세를 불러오는 중이에요 */
  portfolios_goal_error_prices_loading: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_error_prices_loading", inputs, options),
  /** 목표를 달성했어요 — 다음 목표를 정해요 */
  portfolios_goal_error_ripe: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_error_ripe", inputs, options),
  /** 만원 단위 */
  portfolios_goal_increase_amount: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_increase_amount", inputs, options),
  /** 더 모을 금액 */
  portfolios_goal_increase_amount_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_increase_amount_label", inputs, options),
  /** 현재 */
  portfolios_goal_increase_current: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_increase_current", inputs, options),
  /** 목표 */
  portfolios_goal_increase_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_increase_goal", inputs, options),
  /** 목표를 정하는 방법 */
  portfolios_goal_increase_mode_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_increase_mode_label", inputs, options),
  /** % 단위 */
  portfolios_goal_increase_percent: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_increase_percent", inputs, options),
  /** 더 모을 비율 */
  portfolios_goal_increase_percent_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_increase_percent_label", inputs, options),
  /** 부담 없이 정해도 돼요. 나중에 바꿀 수 있어요. */
  portfolios_goal_new_amount_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_amount_description", inputs, options),
  /** 씨앗부터 시작해 목표에 가까워질수록 자라요. */
  portfolios_goal_new_kind_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_kind_description", inputs, options),
  /** 식물 종류 */
  portfolios_goal_new_kind_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_kind_label", inputs, options),
  /** 얼마나 더 모을까요? */
  portfolios_goal_new_question_amount: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_question_amount", inputs, options),
  /** 어떤 식물을 심을까요? */
  portfolios_goal_new_question_kind: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_question_kind", inputs, options),
  /** 목표를 이루면 무엇을 하고 싶나요? */
  portfolios_goal_new_question_wish: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_question_wish", inputs, options),
  /** {index}번째 단계 {name} */
  portfolios_goal_new_step_label: (inputs: { index: CopyValue; name: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_step_label", inputs, options),
  /** 목표 정하기 단계 */
  portfolios_goal_new_steps_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_steps_label", inputs, options),
  /** 목표 정하기 */
  portfolios_goal_new_submit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_submit", inputs, options),
  /** 목표 정하기 */
  portfolios_goal_new_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_title", inputs, options),
  /** 목표를 이루었을 때 알려 드려요. */
  portfolios_goal_new_wish_intro: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_wish_intro", inputs, options),
  /** 예: 오마카세 먹으러 가기 */
  portfolios_goal_new_wish_placeholder: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_new_wish_placeholder", inputs, options),
  /** 목표를 찾을 수 없어요 */
  portfolios_goal_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_not_found_title", inputs, options),
  /** 진행 중 */
  portfolios_goal_period_in_progress: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_period_in_progress", inputs, options),
  /** 목표를 달성했어요 */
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
  /** 중지함 */
  portfolios_goal_stopped: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_goal_stopped", inputs, options),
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
  /** {ticker} · 이미 추가됨 */
  portfolios_import_candidate_added: (inputs: { ticker: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_import_candidate_added", inputs, options),
  /** {ticker} · 비중 {percent}% */
  portfolios_import_candidate_percent: (inputs: { ticker: CopyValue; percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_import_candidate_percent", inputs, options),
  /** {ticker} · 다른 곳에서 선택됨 */
  portfolios_import_candidate_picked: (inputs: { ticker: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_import_candidate_picked", inputs, options),
  /** 계좌나 다른 포트폴리오의 종목을 골라 추가해요 */
  portfolios_import_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_description", inputs, options),
  /** 보유 종목이 있는 계좌가 없어요. */
  portfolios_import_no_accounts: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_no_accounts", inputs, options),
  /** 종목이 있는 다른 포트폴리오가 없어요. */
  portfolios_import_no_portfolios: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_no_portfolios", inputs, options),
  /** 가져올 수 있는 종목이 없어요. */
  portfolios_import_none: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_none", inputs, options),
  /** 계좌 {count} */
  portfolios_import_source_accounts: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_import_source_accounts", inputs, options),
  /** 가져올 곳 */
  portfolios_import_source_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_source_label", inputs, options),
  /** 포트폴리오 {count} */
  portfolios_import_source_portfolios: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_import_source_portfolios", inputs, options),
  /** {count}개 추가 */
  portfolios_import_submit: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_import_submit", inputs, options),
  /** 종목을 선택하세요 */
  portfolios_import_submit_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_submit_empty", inputs, options),
  /** 가져오기 */
  portfolios_import_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_title", inputs, options),
  /** 이름 없는 계좌 */
  portfolios_import_unnamed_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_import_unnamed_account", inputs, options),
  /** 포트폴리오에 없는 종목 {count}개 */
  portfolios_link_blocked_outside: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_link_blocked_outside", inputs, options),
  /** 계좌 {count}개 */
  portfolios_list_account_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_list_account_count", inputs, options),
  /** 포트폴리오 추가 */
  portfolios_list_add: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_list_add", inputs, options),
  /** {count}개 포트폴리오 */
  portfolios_list_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_list_count", inputs, options),
  /** 첫 포트폴리오 만들기 */
  portfolios_list_empty_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_list_empty_action", inputs, options),
  /** 목표 비중을 정의하면 리밸런싱 탭에서 실제 보유와 비교할 수 있어요. */
  portfolios_list_empty_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_list_empty_description", inputs, options),
  /** 포트폴리오가 없어요 */
  portfolios_list_empty_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_list_empty_title", inputs, options),
  /** 연결 계좌 없음 */
  portfolios_list_no_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_list_no_account", inputs, options),
  /** {count}종목 */
  portfolios_list_stock_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_list_stock_count", inputs, options),
  /** 이동 */
  portfolios_move_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_move_confirm", inputs, options),
  /** {account}은(는) 지금 {portfolio}에 연결돼 있어요. */
  portfolios_move_linked_now: (inputs: { account: CopyValue; portfolio: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_move_linked_now", inputs, options),
  /** 이 포트폴리오 */
  portfolios_move_this_portfolio: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_move_this_portfolio", inputs, options),
  /** 정말 이동하시겠습니까? */
  portfolios_move_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_move_title", inputs, options),
  /** {target}(으)로 옮기면 {portfolio}와의 연결은 해제돼요. */
  portfolios_move_unlinked_after: (inputs: { target: CopyValue; portfolio: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_move_unlinked_after", inputs, options),
  /** 고르지 않아도 돼요. 나중에 포트폴리오의 계좌 탭에서 연결할 수 있어요. */
  portfolios_new_accounts_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_accounts_description", inputs, options),
  /** {portfolio}에서 옮겨요 */
  portfolios_new_accounts_moving: (inputs: { portfolio: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_accounts_moving", inputs, options),
  /** 포트폴리오를 만들었어요 */
  portfolios_new_created: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_created", inputs, options),
  /** 포트폴리오 {n} */
  portfolios_new_default_name: (inputs: { n: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_default_name", inputs, options),
  /** 비중이 이 기준을 벗어나면 리밸런싱할 때예요. 나중에 바꿀 수 있어요. */
  portfolios_new_drift_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_drift_description", inputs, options),
  /** 그만두기 */
  portfolios_new_leave_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_leave_confirm", inputs, options),
  /** 적은 내용은 저장되지 않아요. */
  portfolios_new_leave_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_leave_description", inputs, options),
  /** 포트폴리오 만들기를 그만둘까요? */
  portfolios_new_leave_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_leave_title", inputs, options),
  /** 나중에 바꿀 수 있어요. */
  portfolios_new_name_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_name_hint", inputs, options),
  /** 포트폴리오 이름 */
  portfolios_new_name_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_name_label", inputs, options),
  /** 예: 노후 준비 */
  portfolios_new_name_placeholder: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_name_placeholder", inputs, options),
  /** 다음 단계에서 종목마다 비중을 정해요. */
  portfolios_new_pick_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_pick_description", inputs, options),
  /** 이 포트폴리오로 관리할 계좌를 골라 주세요 */
  portfolios_new_question_accounts: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_question_accounts", inputs, options),
  /** 리밸런싱 기준을 정해 주세요 */
  portfolios_new_question_drift: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_question_drift", inputs, options),
  /** 포트폴리오 이름을 지어 주세요 */
  portfolios_new_question_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_question_name", inputs, options),
  /** 어떤 종목을 담을까요? */
  portfolios_new_question_pick: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_question_pick", inputs, options),
  /** 종목마다 비중을 정해 주세요 */
  portfolios_new_question_stocks: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_question_stocks", inputs, options),
  /** 계좌 */
  portfolios_new_step_accounts: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_step_accounts", inputs, options),
  /** 리밸런싱 기준 */
  portfolios_new_step_drift: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_step_drift", inputs, options),
  /** {index}번째 단계 {name} */
  portfolios_new_step_label: (inputs: { index: CopyValue; name: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_step_label", inputs, options),
  /** 이름 */
  portfolios_new_step_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_step_name", inputs, options),
  /** 종목 */
  portfolios_new_step_pick: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_step_pick", inputs, options),
  /** 비중 */
  portfolios_new_step_weights: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_step_weights", inputs, options),
  /** 포트폴리오 만들기 단계 */
  portfolios_new_steps_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_steps_label", inputs, options),
  /** 나중에 포트폴리오에서 바꿀 수 있어요. */
  portfolios_new_stocks_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_stocks_description", inputs, options),
  /** 아직 고른 종목이 없어요. */
  portfolios_new_stocks_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_stocks_empty", inputs, options),
  /** {account} 종목으로 채우기 */
  portfolios_new_stocks_fill_from_account: (inputs: { account: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_stocks_fill_from_account", inputs, options),
  /** {percent}% 넘었어요 */
  portfolios_new_stocks_over: (inputs: { percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_stocks_over", inputs, options),
  /** {percent}% 남았어요 */
  portfolios_new_stocks_remaining: (inputs: { percent: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_stocks_remaining", inputs, options),
  /** 포트폴리오 만들기 */
  portfolios_new_submit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_submit", inputs, options),
  /** 포트폴리오 만들기 */
  portfolios_new_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_title", inputs, options),
  /** 이대로 넘어가기 */
  portfolios_new_under_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_new_under_confirm", inputs, options),
  /** 남은 {remaining}%는 현금으로 두는 것으로 봐요. 이대로 넘어갈까요? */
  portfolios_new_under_description: (inputs: { remaining: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_under_description", inputs, options),
  /** 비중 합계가 {total}%예요 */
  portfolios_new_under_title: (inputs: { total: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_new_under_title", inputs, options),
  /** 아직 지난 목표가 없어요 */
  portfolios_past_goals_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_past_goals_empty", inputs, options),
  /** 지난 목표 */
  portfolios_past_goals_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_past_goals_title", inputs, options),
  /** 비중을 맞추면 자라요 */
  portfolios_plant_bar_blocked_by_drift: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_bar_blocked_by_drift", inputs, options),
  /** 목표 달성! */
  portfolios_plant_bar_goal_reached: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_bar_goal_reached", inputs, options),
  /** 목표를 달성했어요 */
  portfolios_plant_bar_ripe: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_bar_ripe", inputs, options),
  /** {wilt} · {rain} */
  portfolios_plant_condition_both: (inputs: { wilt: CopyValue; rain: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_plant_condition_both", inputs, options),
  /** 꽃·열매 */
  portfolios_plant_fern_stage_bloom: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_fern_stage_bloom", inputs, options),
  /** 어린 잎 */
  portfolios_plant_fern_stage_sapling: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_fern_stage_sapling", inputs, options),
  /** 씨앗 */
  portfolios_plant_fern_stage_seed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_fern_stage_seed", inputs, options),
  /** 새순 */
  portfolios_plant_fern_stage_sprout: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_fern_stage_sprout", inputs, options),
  /** 고사리 */
  portfolios_plant_fern_stage_tree: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_fern_stage_tree", inputs, options),
  /** 고사리 */
  portfolios_plant_kind_fern: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_kind_fern", inputs, options),
  /** 나무 */
  portfolios_plant_kind_tree: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_kind_tree", inputs, options),
  /** 아직 설정된 목표가 없어요 */
  portfolios_plant_no_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_no_goal", inputs, options),
  /** 비가 와요 */
  portfolios_plant_rain: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_rain", inputs, options),
  /** 비가 많이 와요 */
  portfolios_plant_rain_heavy: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_rain_heavy", inputs, options),
  /** 기준 벗어남 */
  portfolios_plant_rebalance_mark: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_rebalance_mark", inputs, options),
  /** 꽃·열매 */
  portfolios_plant_stage_bloom: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_stage_bloom", inputs, options),
  /** 묘목 */
  portfolios_plant_stage_sapling: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_stage_sapling", inputs, options),
  /** 씨앗 */
  portfolios_plant_stage_seed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_stage_seed", inputs, options),
  /** 새싹 */
  portfolios_plant_stage_sprout: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_stage_sprout", inputs, options),
  /** 나무 */
  portfolios_plant_stage_tree: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_stage_tree", inputs, options),
  /** 많이 시들었어요 */
  portfolios_plant_wilt_heavy: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_wilt_heavy", inputs, options),
  /** 시들기 시작했어요 */
  portfolios_plant_wilt_light: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_wilt_light", inputs, options),
  /** 시들해요 */
  portfolios_plant_wilt_medium: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_plant_wilt_medium", inputs, options),
  /** {account} 연결 */
  portfolios_records_account_linked: (inputs: { account: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_records_account_linked", inputs, options),
  /** {account} 연결 해제 */
  portfolios_records_account_unlinked: (inputs: { account: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_records_account_unlinked", inputs, options),
  /** 기준 변경 */
  portfolios_records_criteria_changed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_records_criteria_changed", inputs, options),
  /** 기준 안으로 */
  portfolios_records_drift_ended: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_records_drift_ended", inputs, options),
  /** 기준 벗어남 */
  portfolios_records_drift_started: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_records_drift_started", inputs, options),
  /** 연결한 계좌가 있으면 기록이 쌓여요. */
  portfolios_records_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_records_empty", inputs, options),
  /** 리밸런싱 완료 */
  portfolios_records_rebalancing_completed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_records_rebalancing_completed", inputs, options),
  /** 삭제 */
  portfolios_settings_delete: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_settings_delete", inputs, options),
  /** 목표 비중과 메모가 모두 삭제됩니다. */
  portfolios_settings_delete_confirm_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_settings_delete_confirm_description", inputs, options),
  /** "{name}" 포트폴리오를 삭제할까요? */
  portfolios_settings_delete_confirm_title: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_settings_delete_confirm_title", inputs, options),
  /** 포트폴리오 이름 */
  portfolios_settings_name_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_settings_name_label", inputs, options),
  /** 포트폴리오 이름 */
  portfolios_settings_name_placeholder: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_settings_name_placeholder", inputs, options),
  /** 저장 */
  portfolios_settings_save: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_settings_save", inputs, options),
  /** 포트폴리오 수정 */
  portfolios_settings_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_settings_title", inputs, options),
  /** 연결된 계좌가 있어 담긴 종목은 뺄 수 없어요. */
  portfolios_stocks_locked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_stocks_locked", inputs, options),
  /** 포트폴리오 */
  portfolios_tab_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_tab_label", inputs, options),
  /** 비중 수정 */
  portfolios_weights_edit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_weights_edit", inputs, options),
  /** {name} 비중 */
  portfolios_weights_input_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_weights_input_label", inputs, options),
  /** 버리기 */
  portfolios_weights_leave_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_weights_leave_confirm", inputs, options),
  /** 저장하지 않으면 바꾼 내용이 사라져요. */
  portfolios_weights_leave_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_weights_leave_description", inputs, options),
  /** 바꾼 내용을 버릴까요? */
  portfolios_weights_leave_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_weights_leave_title", inputs, options),
  /** {name} 빼기 */
  portfolios_weights_remove_label: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_weights_remove_label", inputs, options),
  /** 똑같이 나누기 */
  portfolios_weights_split_evenly: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_weights_split_evenly", inputs, options),
  /** 이대로 저장 */
  portfolios_weights_under_save_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_weights_under_save_confirm", inputs, options),
  /** 남은 {remaining}%는 현금으로 두는 것으로 봐요. 이대로 저장할까요? */
  portfolios_weights_under_save_description: (inputs: { remaining: CopyValue }, options?: CopyOptions): string =>
    copyText("portfolios_weights_under_save_description", inputs, options),
  /** 고치면 이력에 남아요 */
  portfolios_wish_sheet_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_description", inputs, options),
  /** 고친 이력 */
  portfolios_wish_sheet_history: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_history", inputs, options),
  /** 지웠어요 */
  portfolios_wish_sheet_history_cleared: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_history_cleared", inputs, options),
  /** 처음 */
  portfolios_wish_sheet_history_first: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_history_first", inputs, options),
  /** 이루면 하고 싶은 일 */
  portfolios_wish_sheet_input_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_input_label", inputs, options),
  /** 목표를 달성하면 하고 싶은 일을 적어 보세요 */
  portfolios_wish_sheet_placeholder: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_placeholder", inputs, options),
  /** 저장 */
  portfolios_wish_sheet_save: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_save", inputs, options),
  /** 이루면 하고 싶은 일 */
  portfolios_wish_sheet_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("portfolios_wish_sheet_title", inputs, options),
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
  /** 지금은 사고팔 종목이 없어요. */
  rebalancing_account_block_no_trades: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_block_no_trades", inputs, options),
  /** 포트폴리오에 없는 종목을 정리한 뒤 시작할 수 있어요. */
  rebalancing_account_block_outside_holdings: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_block_outside_holdings", inputs, options),
  /** 시세를 다시 확인한 뒤 시작할 수 있어요. */
  rebalancing_account_block_prices_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_block_prices_failed", inputs, options),
  /** 시세를 불러오는 중이에요. */
  rebalancing_account_block_prices_loading: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_block_prices_loading", inputs, options),
  /** 시세를 찾을 수 없는 종목을 바꾸거나 뺀 뒤 시작할 수 있어요. */
  rebalancing_account_block_prices_missing: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_block_prices_missing", inputs, options),
  /** 리밸런싱 계산 */
  rebalancing_account_calculate: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_calculate", inputs, options),
  /** 계좌에서 종목 정리하기 */
  rebalancing_account_clean_up_holdings: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_clean_up_holdings", inputs, options),
  /** 모든 종목이 기준 안에 있어요 */
  rebalancing_account_drift_all_within: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_drift_all_within", inputs, options),
  /** 기준을 벗어난 종목 {count}개 */
  rebalancing_account_drift_breached: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_account_drift_breached", inputs, options),
  /** 접기 */
  rebalancing_account_drift_fold: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_drift_fold", inputs, options),
  /** 기준: {rule} 벗어나면 */
  rebalancing_account_drift_rule: (inputs: { rule: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_account_drift_rule", inputs, options),
  /** 나머지 {count}개 보기 */
  rebalancing_account_drift_show_rest: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_account_drift_show_rest", inputs, options),
  /** 기준 안의 종목 */
  rebalancing_account_drift_within_header: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_drift_within_header", inputs, options),
  /** 포트폴리오 수정 */
  rebalancing_account_edit_portfolio: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_edit_portfolio", inputs, options),
  /** 이 계좌에 보유 종목과 거래 가능 금액이 없습니다. 종목을 추가하거나 거래 가능 금액을 입력하세요. */
  rebalancing_account_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_empty", inputs, options),
  /** 진행 중인 리밸런싱 보기 */
  rebalancing_account_in_progress_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_in_progress_action", inputs, options),
  /** 이 계좌에 진행 중인 리밸런싱이 있어요. 먼저 마치거나 삭제한 뒤 새로 시작할 수 있어요. */
  rebalancing_account_in_progress_notice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_in_progress_notice", inputs, options),
  /** 현금이 마이너스(미수)예요. 그만큼 매수는 줄이고 매도는 늘려 계산해요. */
  rebalancing_account_negative_cash: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_negative_cash", inputs, options),
  /** 비중 {target}% · 지금 {actual}% */
  rebalancing_account_percent_line: (inputs: { target: CopyValue; actual: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_account_percent_line", inputs, options),
  /** 종목 시세를 모두 알아야 계산할 수 있어요. */
  rebalancing_account_prices_needed_for_plan: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_prices_needed_for_plan", inputs, options),
  /** 종목 시세를 모두 알아야 비중을 계산할 수 있어요. */
  rebalancing_account_prices_needed_for_weights: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_prices_needed_for_weights", inputs, options),
  /** 시세 다시 확인 */
  rebalancing_account_recheck_prices: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_recheck_prices", inputs, options),
  /** 리밸런싱 시작 */
  rebalancing_account_start: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_start", inputs, options),
  /** 현금성 자산 전부 */
  rebalancing_account_tradable_all_cash: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_tradable_all_cash", inputs, options),
  /** 현금성 자산 {amount} */
  rebalancing_account_tradable_cash: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_account_tradable_cash", inputs, options),
  /** 되돌리기 */
  rebalancing_account_tradable_reset: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_tradable_reset", inputs, options),
  /** 거래 가능 금액 */
  rebalancing_account_tradable_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_account_tradable_title", inputs, options),
  /** 계좌가 삭제되어 반영할 수 없어요. 기록만 남겨요. */
  rebalancing_complete_account_deleted: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_account_deleted", inputs, options),
  /** 계좌에 반영하기 */
  rebalancing_complete_apply: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_apply", inputs, options),
  /** 주문가능금액 */
  rebalancing_complete_cash_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_cash_label", inputs, options),
  /** 현금이 {shortfall}원 모자라요. 계좌 현금이 {after}(부족)으로 남아요. */
  rebalancing_complete_cash_short: (inputs: { shortfall: CopyValue; after: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_cash_short", inputs, options),
  /** 부족 */
  rebalancing_complete_cash_short_badge: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_cash_short_badge", inputs, options),
  /** 체결가 {price}원 */
  rebalancing_complete_filled_price: (inputs: { price: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_filled_price", inputs, options),
  /** 계좌에 반영할 매매가 없어요. */
  rebalancing_complete_no_changes: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_no_changes", inputs, options),
  /** {change}주 */
  rebalancing_complete_quantity_change: (inputs: { change: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_quantity_change", inputs, options),
  /** 계좌는 그대로 두고 기록만 남겨요. 나중에 이 기록을 계좌에 반영할 수는 없어요. */
  rebalancing_complete_record_only_notice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_record_only_notice", inputs, options),
  /** {names}은(는) 예상 수량이 없거나 보유하지 않은 종목이라 반영하지 않아요. */
  rebalancing_complete_skipped: (inputs: { names: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_skipped", inputs, options),
  /** 남은 매매 {count}건은 하지 않은 것으로 기록되고, 계좌에도 반영되지 않아요. */
  rebalancing_complete_stop_notice: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_stop_notice", inputs, options),
  /** 주문 중인 {count}건은 증권사 앱에서 따로 취소해 주세요. */
  rebalancing_complete_stop_ordered: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_stop_ordered", inputs, options),
  /** 부분 체결된 {count}건은 체결된 수량만 반영돼요. */
  rebalancing_complete_stop_partial: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_stop_partial", inputs, options),
  /** {apply, select, apply {계좌에 반영하고 } record {기록만 남기고 } other {}}{kind, select, stop {중단하기} other {완료하기}} */
  rebalancing_complete_submit: (inputs: { apply: string; kind: string }, options?: CopyOptions): string =>
    copyText("rebalancing_complete_submit", inputs, options),
  /** 리밸런싱을 완료할까요? */
  rebalancing_complete_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_title", inputs, options),
  /** 리밸런싱을 중단할까요? */
  rebalancing_complete_title_stop: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_complete_title_stop", inputs, options),
  /** {month}월 {day}일 */
  rebalancing_date_month_day: (inputs: { month: CopyValue; day: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_date_month_day", inputs, options),
  /** {year}년 {month}월 {day}일 */
  rebalancing_date_with_year: (inputs: { year: CopyValue; month: CopyValue; day: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_date_with_year", inputs, options),
  /** 포트폴리오로 이동 */
  rebalancing_detail_no_portfolio_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_detail_no_portfolio_action", inputs, options),
  /** 연결된 포트폴리오가 없어요 */
  rebalancing_detail_no_portfolio_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_detail_no_portfolio_title", inputs, options),
  /** 포트폴리오 설정으로 */
  rebalancing_detail_no_targets_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_detail_no_targets_action", inputs, options),
  /** "{name}" 포트폴리오에서 목표 종목과 비중을 먼저 설정해주세요. */
  rebalancing_detail_no_targets_description: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_detail_no_targets_description", inputs, options),
  /** 목표 비중이 없어요 */
  rebalancing_detail_no_targets_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_detail_no_targets_title", inputs, options),
  /** 리밸런싱 목록으로 */
  rebalancing_detail_not_found_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_detail_not_found_action", inputs, options),
  /** 계좌를 찾을 수 없어요 */
  rebalancing_detail_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_detail_not_found_title", inputs, options),
  /** 완료하기 */
  rebalancing_home_badge_ready: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_badge_ready", inputs, options),
  /** 중단 */
  rebalancing_home_badge_stopped: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_badge_stopped", inputs, options),
  /** 아직 완료한 리밸런싱이 없어요. 매매를 모두 마치고 완료하면 여기에 기록돼요. */
  rebalancing_home_completed_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_completed_empty", inputs, options),
  /** {year}년 {month}월 */
  rebalancing_home_completed_month: (inputs: { year: CopyValue; month: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_home_completed_month", inputs, options),
  /** 계좌를 골라 목표 비중과의 차이를 계산하고, 사고팔 종목을 매매 목록으로 만들어 하나씩 처리하세요. */
  rebalancing_home_empty_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_empty_description", inputs, options),
  /** 진행 중인 리밸런싱이 없어요 */
  rebalancing_home_empty_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_empty_title", inputs, options),
  /** 진행 중인 리밸런싱이 없어요. */
  rebalancing_home_in_progress_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_in_progress_empty", inputs, options),
  /** 새 리밸런싱 */
  rebalancing_home_new: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_new", inputs, options),
  /** 모든 매매를 마쳤어요. 눌러서 리밸런싱을 완료하세요. */
  rebalancing_home_ready_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_ready_hint", inputs, options),
  /** {date} 시작 */
  rebalancing_home_started_on: (inputs: { date: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_home_started_on", inputs, options),
  /** 완료 기록 {count} */
  rebalancing_home_tab_completed: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_home_tab_completed", inputs, options),
  /** 진행 중 {count} */
  rebalancing_home_tab_in_progress: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_home_tab_in_progress", inputs, options),
  /** 이름 없는 계좌 */
  rebalancing_home_unnamed_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_home_unnamed_account", inputs, options),
  /** 계좌 탭으로 이동 */
  rebalancing_list_empty_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_empty_action", inputs, options),
  /** 투자 계좌를 추가하고 포트폴리오에 연결하면 계좌별로 리밸런싱할 수 있어요. */
  rebalancing_list_empty_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_empty_description", inputs, options),
  /** 투자 계좌가 없어요 */
  rebalancing_list_empty_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_empty_title", inputs, options),
  /** 기준 벗어남 */
  rebalancing_list_group_outside: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_group_outside", inputs, options),
  /** 판단 불가 */
  rebalancing_list_group_unknown: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_group_unknown", inputs, options),
  /** 연결된 포트폴리오 없음 */
  rebalancing_list_group_unlinked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_group_unlinked", inputs, options),
  /** 기준 안 */
  rebalancing_list_group_within: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_group_within", inputs, options),
  /** 리밸런싱 진행 중 {done}/{total} */
  rebalancing_list_in_progress: (inputs: { done: CopyValue; total: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_list_in_progress", inputs, options),
  /** {name} · 기준 벗어남 */
  rebalancing_list_status_outside: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_list_status_outside", inputs, options),
  /** {name} · 판단 불가 */
  rebalancing_list_status_unknown: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_list_status_unknown", inputs, options),
  /** {name} · 기준 안 */
  rebalancing_list_status_within: (inputs: { name: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_list_status_within", inputs, options),
  /** 연결된 포트폴리오 없음 */
  rebalancing_list_unlinked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_unlinked", inputs, options),
  /** 이름 없는 계좌 */
  rebalancing_list_unnamed_account: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_list_unnamed_account", inputs, options),
  /** 리밸런싱 진행 */
  rebalancing_live_channel_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_live_channel_name", inputs, options),
  /** 다 끝남 */
  rebalancing_live_compact_done: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_live_compact_done", inputs, options),
  /** 남은 {count}건 */
  rebalancing_live_compact_remaining: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_live_compact_remaining", inputs, options),
  /** 눌러서 리밸런싱을 마무리하세요 */
  rebalancing_live_done_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_live_done_detail", inputs, options),
  /** {current}/{count} */
  rebalancing_live_position: (inputs: { current: CopyValue; count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_live_position", inputs, options),
  /** 주당 {price}원 */
  rebalancing_live_price: (inputs: { price: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_live_price", inputs, options),
  /** {quantity}주 */
  rebalancing_live_quantity: (inputs: { quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_live_quantity", inputs, options),
  /** 남은 거래 {count}건 */
  rebalancing_live_remaining: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_live_remaining", inputs, options),
  /** {account} 리밸런싱 중 */
  rebalancing_live_title: (inputs: { account: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_live_title", inputs, options),
  /** 새 리밸런싱 */
  rebalancing_new_screen_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_new_screen_title", inputs, options),
  /** 포트폴리오의 계좌 탭에서 이 계좌를 연결하면 목표 비중대로 리밸런싱할 수 있어요. */
  rebalancing_no_portfolio_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_no_portfolio_description", inputs, options),
  /** {list}. 포트폴리오에 종목을 추가하거나 계좌에서 정리한 뒤 시작해 주세요. */
  rebalancing_outside_holdings_blocking_description: (inputs: { list: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_outside_holdings_blocking_description", inputs, options),
  /** 포트폴리오에 없는 종목이 있어 리밸런싱을 시작할 수 없어요 */
  rebalancing_outside_holdings_blocking_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_outside_holdings_blocking_title", inputs, options),
  /** {list}. 이 종목의 금액은 목표 비중 계산에 넣지 않아요. */
  rebalancing_outside_holdings_description: (inputs: { list: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_outside_holdings_description", inputs, options),
  /** {name} {quantity}주 */
  rebalancing_outside_holdings_item: (inputs: { name: CopyValue; quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_outside_holdings_item", inputs, options),
  /** 포트폴리오에 없는 종목은 리밸런싱에서 제외하고 계산해요 */
  rebalancing_outside_holdings_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_outside_holdings_title", inputs, options),
  /** {count}건 */
  rebalancing_plan_section_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_plan_section_count", inputs, options),
  /** 총 {total}원 */
  rebalancing_plan_section_total: (inputs: { total: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_plan_section_total", inputs, options),
  /** 지금보다 {count}일 전 가격이에요. 시세가 달라졌을 수 있어요. */
  rebalancing_price_age_days: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_price_age_days", inputs, options),
  /** 지금보다 {count}시간 전 가격이에요. 시세가 달라졌을 수 있어요. */
  rebalancing_price_age_hours: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_price_age_hours", inputs, options),
  /** 지금보다 {count}분 전 가격이에요. 시세가 달라졌을 수 있어요. */
  rebalancing_price_age_minutes: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_price_age_minutes", inputs, options),
  /** 주문가능금액 */
  rebalancing_result_cash_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_result_cash_label", inputs, options),
  /** (부족) */
  rebalancing_result_cash_short: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_result_cash_short", inputs, options),
  /** 목표 {percent} */
  rebalancing_result_target: (inputs: { percent: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_result_target", inputs, options),
  /** 리밸런싱 결과 */
  rebalancing_result_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_result_title", inputs, options),
  /** 새로 넣은 돈 {amount} 포함 */
  rebalancing_session_cash_added: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_session_cash_added", inputs, options),
  /** 남은 거래를 다 하면 */
  rebalancing_session_cash_expected_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_cash_expected_label", inputs, options),
  /** 사는 주문에 {amount}원 묶임 */
  rebalancing_session_cash_held: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_session_cash_held", inputs, options),
  /** 남겨 둔 돈 {amount} 제외 */
  rebalancing_session_cash_kept: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_session_cash_kept", inputs, options),
  /** 이대로면 돈이 모자라요. 사는 수량을 줄여서 기록하세요. */
  rebalancing_session_cash_short: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_cash_short", inputs, options),
  /** 쓸 수 있는 돈 */
  rebalancing_session_cash_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_cash_title", inputs, options),
  /** 리밸런싱 완료하기 */
  rebalancing_session_complete: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_complete", inputs, options),
  /** 모든 매매를 마쳤어요. 리밸런싱 기록에 남았습니다. */
  rebalancing_session_completed_notice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_completed_notice", inputs, options),
  /** 삭제 */
  rebalancing_session_delete: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_delete", inputs, options),
  /** 완료 기록에서 사라집니다. 계좌에 반영한 내용은 그대로예요. */
  rebalancing_session_delete_completed_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_delete_completed_description", inputs, options),
  /** 기록한 주문과 체결이 함께 사라지고, 계좌에는 반영되지 않아요. */
  rebalancing_session_delete_in_progress_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_delete_in_progress_description", inputs, options),
  /** 리밸런싱 삭제 */
  rebalancing_session_delete_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_delete_label", inputs, options),
  /** 이 리밸런싱을 삭제할까요? */
  rebalancing_session_delete_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_delete_title", inputs, options),
  /** {count}건 */
  rebalancing_session_list_count: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_session_list_count", inputs, options),
  /** 거래할 종목 */
  rebalancing_session_list_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_list_title", inputs, options),
  /** 거래 내역 */
  rebalancing_session_list_title_ended: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_list_title_ended", inputs, options),
  /** 리밸런싱 목록으로 */
  rebalancing_session_not_found_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_not_found_action", inputs, options),
  /** 리밸런싱을 찾을 수 없어요 */
  rebalancing_session_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_not_found_title", inputs, options),
  /** 가격 기준 시각이 기록되지 않았어요 */
  rebalancing_session_price_as_of_missing: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_price_as_of_missing", inputs, options),
  /** 하나씩 기록하기 */
  rebalancing_session_record_one_by_one: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_record_one_by_one", inputs, options),
  /** 판 금액은 쓸 수 있는 돈에 더해져요. */
  rebalancing_session_sell_first_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_sell_first_hint", inputs, options),
  /** 평가액 낮은 순 */
  rebalancing_session_sort_eval_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_sort_eval_asc", inputs, options),
  /** 평가액 높은 순 */
  rebalancing_session_sort_eval_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_sort_eval_desc", inputs, options),
  /** 이름 오름차순 */
  rebalancing_session_sort_name_asc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_sort_name_asc", inputs, options),
  /** 이름 내림차순 */
  rebalancing_session_sort_name_desc: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_sort_name_desc", inputs, options),
  /** 매매 정렬 */
  rebalancing_session_sort_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_sort_title", inputs, options),
  /** 남은 {count}건은 하지 않고 끝내기 */
  rebalancing_session_stop_remaining: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_session_stop_remaining", inputs, options),
  /** 매매 {count}건을 하지 않고 중단했어요. 리밸런싱 기록에 남았습니다. */
  rebalancing_session_stopped_notice: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_session_stopped_notice", inputs, options),
  /** 리밸런싱 */
  rebalancing_session_title_fallback: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_session_title_fallback", inputs, options),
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
  /** 아래에서 리밸런싱을 마무리하세요. */
  rebalancing_steps_all_done_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_all_done_description", inputs, options),
  /** 모든 거래를 마쳤어요 */
  rebalancing_steps_all_done_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_all_done_title", inputs, options),
  /** 다음 거래 */
  rebalancing_steps_next: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_next", inputs, options),
  /** 이전 거래 */
  rebalancing_steps_previous: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_previous", inputs, options),
  /** 에 */
  rebalancing_steps_price_suffix: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_price_suffix", inputs, options),
  /** 거래 진행 */
  rebalancing_steps_progress_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_progress_label", inputs, options),
  /** 쓸 수 있는 돈보다 {amount} 많아요 */
  rebalancing_steps_shortfall: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_steps_shortfall", inputs, options),
  /** 전체 {count}건 보기 */
  rebalancing_steps_show_all: (inputs: { count: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_steps_show_all", inputs, options),
  /** {index}번째 거래 {name} */
  rebalancing_steps_step_label: (inputs: { index: CopyValue; name: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_steps_step_label", inputs, options),
  /** 매수했어요 */
  rebalancing_steps_verb_bought: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_verb_bought", inputs, options),
  /** 매수 */
  rebalancing_steps_verb_buy: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_verb_buy", inputs, options),
  /** 매수 중 */
  rebalancing_steps_verb_buying: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_verb_buying", inputs, options),
  /** 매도 */
  rebalancing_steps_verb_sell: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_verb_sell", inputs, options),
  /** 매도 중 */
  rebalancing_steps_verb_selling: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_verb_selling", inputs, options),
  /** 매도했어요 */
  rebalancing_steps_verb_sold: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_steps_verb_sold", inputs, options),
  /** 리밸런싱 */
  rebalancing_tab_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_tab_label", inputs, options),
  /** {amount}원 */
  rebalancing_task_amount: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_task_amount", inputs, options),
  /** 매수 */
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
  /** 매도 */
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
  /** 다 거래됐어요 */
  rebalancing_trade_all_filled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_all_filled", inputs, options),
  /** 이미 거래된 {filled}주보다 많아야 해요 */
  rebalancing_trade_amend_too_small: (inputs: { filled: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_amend_too_small", inputs, options),
  /** 거래 금액 */
  rebalancing_trade_amount_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_amount_label", inputs, options),
  /** 고치기 취소 */
  rebalancing_trade_cancel_edit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_cancel_edit", inputs, options),
  /** 주문 취소 */
  rebalancing_trade_cancel_order: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_cancel_order", inputs, options),
  /** 남은 주문 취소 */
  rebalancing_trade_cancel_remaining_order: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_cancel_remaining_order", inputs, options),
  /** 쓸 수 있는 돈 */
  rebalancing_trade_cash_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_cash_label", inputs, options),
  /** 주문 바꾸기 */
  rebalancing_trade_change_order: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_change_order", inputs, options),
  /** 기록 바꾸기 */
  rebalancing_trade_change_record: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_change_record", inputs, options),
  /** 주문 고치기 */
  rebalancing_trade_edit_order: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_edit_order", inputs, options),
  /** 기록 고치기 */
  rebalancing_trade_edit_record: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_edit_record", inputs, options),
  /** 완료하거나 중단한 리밸런싱의 매매는 고칠 수 없어요. */
  rebalancing_trade_ended_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_ended_description", inputs, options),
  /** 끝난 리밸런싱이에요 */
  rebalancing_trade_ended_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_ended_title", inputs, options),
  /** 남은 주문 {remaining}주 */
  rebalancing_trade_fill_hint: (inputs: { remaining: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_fill_hint", inputs, options),
  /** 남은 주문 {remaining}주 중 일부 · 나머지 {rest}주는 주문한 채로 남아요 */
  rebalancing_trade_fill_hint_partial: (inputs: { remaining: CopyValue; rest: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_fill_hint_partial", inputs, options),
  /** 바로 거래됨 */
  rebalancing_trade_filled_now: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_filled_now", inputs, options),
  /** {label} · 계산 {quantity}주 */
  rebalancing_trade_headline: (inputs: { label: CopyValue; quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_headline", inputs, options),
  /** {label} · 계산 {quantity}주 · {price}원 기준 */
  rebalancing_trade_headline_with_price: (inputs: { label: CopyValue; quantity: CopyValue; price: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_headline_with_price", inputs, options),
  /** 매매를 찾을 수 없어요 */
  rebalancing_trade_not_found_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_not_found_title", inputs, options),
  /** 주문 {quantity}주 · 1주 {price}원 */
  rebalancing_trade_order_line: (inputs: { quantity: CopyValue; price: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_order_line", inputs, options),
  /** 주문 {quantity}주 중 {filled}주 거래됨 */
  rebalancing_trade_order_partial: (inputs: { quantity: CopyValue; filled: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_order_partial", inputs, options),
  /** 보유한 {held}주보다 많아요. 보유 수량까지만 계좌에 반영돼요. */
  rebalancing_trade_oversold: (inputs: { held: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_oversold", inputs, options),
  /** 일부만 거래됐어요 */
  rebalancing_trade_partially_filled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_partially_filled", inputs, options),
  /** 거래된 가격 (1주) */
  rebalancing_trade_price_filled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_price_filled", inputs, options),
  /** 거래된 1주 가격을 입력하세요 */
  rebalancing_trade_price_hint_fill_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_price_hint_fill_empty", inputs, options),
  /** 주문한 1주 가격을 입력하세요 */
  rebalancing_trade_price_hint_order_empty: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_price_hint_order_empty", inputs, options),
  /** 시작할 때 가격 {price}원 */
  rebalancing_trade_price_hint_start: (inputs: { price: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_price_hint_start", inputs, options),
  /** 한 칸 {tick}원 */
  rebalancing_trade_price_hint_tick: (inputs: { tick: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_price_hint_tick", inputs, options),
  /** 주문한 가격 (1주) */
  rebalancing_trade_price_ordered: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_price_ordered", inputs, options),
  /** 저장 */
  rebalancing_trade_primary_filled: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_primary_filled", inputs, options),
  /** 거래가 끝났어요 */
  rebalancing_trade_primary_ordered: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_primary_ordered", inputs, options),
  /** 증권사에서 주문했어요 */
  rebalancing_trade_primary_pending: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_primary_pending", inputs, options),
  /** 계산 {quantity}주와 달라요 · 쓸 수 있는 돈이 남거나 모자랄 수 있어요 */
  rebalancing_trade_quantity_differs: (inputs: { quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_quantity_differs", inputs, options),
  /** 이번에 더 {action, select, sell {판} other {산}} 수량 */
  rebalancing_trade_quantity_more: (inputs: { action: string }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_quantity_more", inputs, options),
  /** 주문한 수량 */
  rebalancing_trade_quantity_ordered: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_quantity_ordered", inputs, options),
  /** {action, select, sell {판} other {산}} 수량 */
  rebalancing_trade_quantity_traded: (inputs: { action: string }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_quantity_traded", inputs, options),
  /** 기록하기 */
  rebalancing_trade_record: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_record", inputs, options),
  /** 고친 주문 저장 */
  rebalancing_trade_save_amend: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_save_amend", inputs, options),
  /** 쓸 수 있는 돈이 {amount}원 모자라요. 그대로 기록하면 리밸런싱을 마칠 때 계좌 현금이 −{amount}원으로 남아요. */
  rebalancing_trade_shortfall: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_shortfall", inputs, options),
  /** 모자란 {amount}원은 현금 마이너스로 두고 기록할게요 */
  rebalancing_trade_shortfall_confirm: (inputs: { amount: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_shortfall_confirm", inputs, options),
  /** {action, select, sell {매도} other {매수}}{status, select, ordered { 주문함} filled { 끝남} partial { 일부 거래됨} other {}} */
  rebalancing_trade_status_label: (inputs: { action: string; status: string }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_status_label", inputs, options),
  /** {step} 내리기 */
  rebalancing_trade_step_down: (inputs: { step: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_step_down", inputs, options),
  /** 1주 */
  rebalancing_trade_step_share: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_step_share", inputs, options),
  /** 한 칸 */
  rebalancing_trade_step_tick: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_step_tick", inputs, options),
  /** {step} 올리기 */
  rebalancing_trade_step_up: (inputs: { step: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_step_up", inputs, options),
  /** 매매 */
  rebalancing_trade_title_fallback: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_title_fallback", inputs, options),
  /** 기록 취소 */
  rebalancing_trade_undo_record: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_undo_record", inputs, options),
  /** 주 */
  rebalancing_trade_unit_shares: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_unit_shares", inputs, options),
  /** 원 */
  rebalancing_trade_unit_won: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_trade_unit_won", inputs, options),
  /** 살 수 있는 {quantity}주로 바꾸기 */
  rebalancing_trade_use_affordable: (inputs: { quantity: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_trade_use_affordable", inputs, options),
  /** 시세를 모르는 종목이 있어 리밸런싱을 시작할 수 없어요 */
  rebalancing_unpriced_blocking_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_unpriced_blocking_title", inputs, options),
  /** {names}: 시세를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 확인해 주세요. */
  rebalancing_unpriced_failed: (inputs: { names: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_unpriced_failed", inputs, options),
  /** {names}: 시세를 찾을 수 없어요. 상장폐지됐거나 거래되지 않는 종목일 수 있어요. */
  rebalancing_unpriced_missing: (inputs: { names: CopyValue }, options?: CopyOptions): string =>
    copyText("rebalancing_unpriced_missing", inputs, options),
  /** 다시 확인해도 같으면 포트폴리오의 종목 비중에서 빼거나 다른 종목으로 바꿔 주세요. 그 종목을 보유 중이면 계좌에서도 정리해야 시작할 수 있어요. */
  rebalancing_unpriced_missing_hint: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_unpriced_missing_hint", inputs, options),
  /** 시세를 모르는 종목이 있어요 */
  rebalancing_unpriced_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("rebalancing_unpriced_title", inputs, options),
  /** 파일을 확인하지 못했어요. 다시 시도해 주세요. */
  settings_backup_check_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_check_failed", inputs, options),
  /** 파일에 담긴 항목은 지금 데이터를 덮어써요. 필요하면 먼저 내보내기로 백업해 두세요. */
  settings_backup_confirm_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_confirm_description", inputs, options),
  /** 데이터를 가져올까요? */
  settings_backup_confirm_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_confirm_title", inputs, options),
  /** 파일이 손상돼 열 수 없어요. 다시 내보낸 파일로 시도해 주세요. */
  settings_backup_corrupt: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_corrupt", inputs, options),
  /** 이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요. */
  settings_backup_device_save_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_device_save_failed", inputs, options),
  /** 계좌 {accounts} · 포트폴리오 {portfolios} · 리밸런싱 {rebalancings}개를 백업 파일로 저장해요 */
  settings_backup_export_detail: (inputs: { accounts: CopyValue; portfolios: CopyValue; rebalancings: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_backup_export_detail", inputs, options),
  /** 백업 파일을 만들지 못했어요. 다시 시도해 주세요. */
  settings_backup_export_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_export_failed", inputs, options),
  /** 내보내지 못했어요 */
  settings_backup_export_failed_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_export_failed_title", inputs, options),
  /** 다른 기기에서도, 앱을 다시 깐 뒤에도 이 파일로 데이터를 되살릴 수 있어요. */
  settings_backup_export_sheet_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_export_sheet_description", inputs, options),
  /** 백업 파일 내보내기 */
  settings_backup_export_sheet_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_export_sheet_title", inputs, options),
  /** 내보내기 */
  settings_backup_export_submit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_export_submit", inputs, options),
  /** 데이터 내보내기 */
  settings_backup_export_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_export_title", inputs, options),
  /** 클라우드에 저장 중에 가져오면 데이터가 꼬일 수 있어 막아 두었어요. 설정의 저장 위치에서 이 기기에만 저장으로 바꾼 뒤 가져와 주세요. */
  settings_backup_import_cloud_blocked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_import_cloud_blocked", inputs, options),
  /** 클라우드에 저장 중에 가져오면 데이터가 꼬일 수 있어 막아 두었어요. 이 기기에만 저장으로 바꾼 뒤 가져와 주세요 */
  settings_backup_import_cloud_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_import_cloud_detail", inputs, options),
  /** 내보낸 씨드북 백업 파일의 항목으로 지금 데이터를 바꿔요 */
  settings_backup_import_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_import_detail", inputs, options),
  /** 데이터 가져오기 */
  settings_backup_import_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_import_title", inputs, options),
  /** 불러오지 못했어요 */
  settings_backup_load_failed_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_load_failed_title", inputs, options),
  /** 파일을 열 때 비밀번호를 물어요 */
  settings_backup_lock_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_lock_detail", inputs, options),
  /** 비밀번호로 잠그기 */
  settings_backup_lock_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_lock_title", inputs, options),
  /** 씨드북 백업 파일이 아니에요. 씨드북에서 내보낸 백업 파일을 골라 주세요. */
  settings_backup_not_seedbook_file: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_not_seedbook_file", inputs, options),
  /** 덮어쓰기 */
  settings_backup_overwrite: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_overwrite", inputs, options),
  /** 비밀번호 확인 */
  settings_backup_password_confirm_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_password_confirm_label", inputs, options),
  /** {min}자 이상 */
  settings_backup_password_description: (inputs: { min: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_backup_password_description", inputs, options),
  /** 비밀번호를 잊으면 이 파일을 열 수 없어요. 비밀번호는 어디에도 저장하지 않아 씨드북도 찾아 드릴 수 없어요. */
  settings_backup_password_forget_warning: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_password_forget_warning", inputs, options),
  /** 비밀번호 */
  settings_backup_password_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_password_label", inputs, options),
  /** 비밀번호가 서로 달라요 */
  settings_backup_password_mismatch: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_password_mismatch", inputs, options),
  /** 파일을 읽지 못했어요. 다시 시도해 주세요. */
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
  /** 내보낼 때 정한 비밀번호를 입력해 주세요. */
  settings_backup_unlock_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_unlock_description", inputs, options),
  /** 열기 */
  settings_backup_unlock_submit: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_unlock_submit", inputs, options),
  /** 잠긴 백업 파일이에요 */
  settings_backup_unlock_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_unlock_title", inputs, options),
  /** 이 앱에서 열 수 없는 파일이에요. 앱을 업데이트한 뒤 다시 시도해 주세요. */
  settings_backup_unsupported: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_unsupported", inputs, options),
  /** 비밀번호가 맞지 않아요 */
  settings_backup_wrong_password: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_backup_wrong_password", inputs, options),
  /** 앱 잠금은 켰어요. 로그인에는 아직 쓸 수 없어요. 잠시 뒤 다시 시도해 주세요 */
  settings_biometric_login_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_biometric_login_failed", inputs, options),
  /** 앱 잠금은 켰어요. 로그인에도 쓰려면 로그아웃한 뒤 다시 로그인해서 켜 주세요 */
  settings_biometric_login_reauth: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_biometric_login_reauth", inputs, options),
  /** 꺼짐 · 앱 잠금과 로그인에 써요 */
  settings_biometric_off: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_biometric_off", inputs, options),
  /** 켜짐 · 앱을 열거나 {minutes}분 넘게 떠나 있으면 잠기고, 로그인에도 써요 */
  settings_biometric_on: (inputs: { minutes: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_biometric_on", inputs, options),
  /** {kind, select, faceId {Face ID} touchId {Touch ID} fingerprint {지문} other {생체 인증}} 사용 */
  settings_biometric_title: (inputs: { kind: string }, options?: CopyOptions): string =>
    copyText("settings_biometric_title", inputs, options),
  /** 탈퇴하기 */
  settings_delete_account_confirm: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_account_confirm", inputs, options),
  /** 탈퇴하면 계좌·포트폴리오·리밸런싱 기록과 설정이 서버와 이 기기에서 모두 삭제되고 되돌릴 수 없어요. */
  settings_delete_account_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_account_description", inputs, options),
  /** 탈퇴하지 못했어요. 잠시 후 다시 시도해주세요. */
  settings_delete_account_failed: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_account_failed", inputs, options),
  /** 다시 로그인 */
  settings_delete_account_reauth_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_account_reauth_action", inputs, options),
  /** 보안을 위해 로그인한 지 하루가 지나면 탈퇴 전에 다시 로그인해야 해요. */
  settings_delete_account_reauth_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_account_reauth_description", inputs, options),
  /** 다시 로그인이 필요해요 */
  settings_delete_account_reauth_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_account_reauth_title", inputs, options),
  /** 회원 탈퇴 */
  settings_delete_account_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_delete_account_title", inputs, options),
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
  /** 여기 연결한 수단으로만 이 계정에 로그인할 수 있어요. */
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
  /** 휴대폰에서 씨드북 알림이 꺼져 있어요. 켜기 전까지는 알림함에서만 볼 수 있어요. */
  settings_notifications_blocked_in_app_inbox: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_blocked_in_app_inbox", inputs, options),
  /** 알림이 꺼져 있어요. 휴대폰 설정 → 씨드북 → 알림에서 허용하면 알림으로도 받아요. */
  settings_notifications_blocked_inbox: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_blocked_inbox", inputs, options),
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
  /** 휴대폰 설정에서 씨드북의 잠금화면 표시가 꺼져 있어요. */
  settings_notifications_live_blocked: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_live_blocked", inputs, options),
  /** 리밸런싱 중에 잠금화면에서 남은 거래를 넘겨 볼 수 있어요. 이 기기에만 적용돼요. */
  settings_notifications_live_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_live_detail", inputs, options),
  /** 몇 건이 끝났는지만 보여요 */
  settings_notifications_live_hide_detail: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_live_hide_detail", inputs, options),
  /** 종목·수량 숨기기 */
  settings_notifications_live_hide_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_live_hide_title", inputs, options),
  /** 잠금화면 */
  settings_notifications_live_section: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_live_section", inputs, options),
  /** 리밸런싱 진행 보이기 */
  settings_notifications_live_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_live_title", inputs, options),
  /** 공지는 알림함에서 볼 수 있어요. 목표·포트폴리오·리밸런싱 알림은 클라우드에 저장할 때 받을 수 있어요. */
  settings_notifications_local_assets_notice: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_notifications_local_assets_notice", inputs, options),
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
  /** 이 기기에 저장하지 못했어요 */
  settings_storage_error_device_save: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_error_device_save", inputs, options),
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
  /** 자산 데이터를 받는 중 (1/2) */
  settings_storage_progress_download: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_progress_download", inputs, options),
  /** 계좌 금액 기록을 맞추고 있어요 */
  settings_storage_progress_history: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_progress_history", inputs, options),
  /** 받을 데이터를 준비하고 있어요 */
  settings_storage_progress_prepare_download: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_progress_prepare_download", inputs, options),
  /** 올릴 데이터를 준비하고 있어요 */
  settings_storage_progress_prepare_upload: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_progress_prepare_upload", inputs, options),
  /** 자산 데이터를 올리는 중 (1/2) */
  settings_storage_progress_upload: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_progress_upload", inputs, options),
  /** 일부 변경을 저장하지 못했어요 */
  settings_storage_stop_quarantine: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_stop_quarantine", inputs, options),
  /** 서버 업데이트를 기다리는 중이에요 */
  settings_storage_stop_server_behind: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_stop_server_behind", inputs, options),
  /** 다시 로그인하면 동기화가 이어져요 */
  settings_storage_stop_unauthenticated: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_stop_unauthenticated", inputs, options),
  /** 앱을 업데이트해야 동기화가 다시 켜져요 */
  settings_storage_stop_update_required: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_stop_update_required", inputs, options),
  /** 저장 위치를 바꾸지 못했어요 */
  settings_storage_switch_failed_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_storage_switch_failed_title", inputs, options),
  /** {month}월 {day}일 {hour}시 {minute}분 */
  settings_storage_sync_time: (inputs: { month: CopyValue; day: CopyValue; hour: CopyValue; minute: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_storage_sync_time", inputs, options),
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
  /** 정식 업데이트로 돌아왔어요 */
  settings_version_beta_off: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_version_beta_off", inputs, options),
  /** 베타 업데이트를 받아요. 앱을 다시 열면 적용돼요 */
  settings_version_beta_on: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("settings_version_beta_on", inputs, options),
  /** 빌드 {build} */
  settings_version_build: (inputs: { build: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_version_build", inputs, options),
  /** 버전 {version} */
  settings_version_title: (inputs: { version: CopyValue }, options?: CopyOptions): string =>
    copyText("settings_version_title", inputs, options),
  /** 씨드북 */
  site_brand_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_brand_name", inputs, options),
  /** App Store에서 다운로드하기 */
  site_home_app_store_badge_alt: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_app_store_badge_alt", inputs, options),
  /** 채권 */
  site_home_check_example_bond: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_check_example_bond", inputs, options),
  /** 국내 주식 */
  site_home_check_example_domestic_stock: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_check_example_domestic_stock", inputs, options),
  /** 240만원 줄이기 */
  site_home_check_example_domestic_stock_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_check_example_domestic_stock_action", inputs, options),
  /** 해외 주식 */
  site_home_check_example_foreign_stock: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_check_example_foreign_stock", inputs, options),
  /** 240만원 늘리기 */
  site_home_check_example_foreign_stock_action: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_check_example_foreign_stock_action", inputs, options),
  /** 기준 안 */
  site_home_check_example_inside: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_check_example_inside", inputs, options),
  /** 노후 포트폴리오 비중 확인 */
  site_home_check_example_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_check_example_title", inputs, options),
  /** 지금 {now}% · 기준 {standard}% */
  site_home_check_example_weights: (inputs: { now: CopyValue; standard: CopyValue }, options?: CopyOptions): string =>
    copyText("site_home_check_example_weights", inputs, options),
  /** 어떤 목표부터 */
  site_home_closing_title_line1: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_closing_title_line1", inputs, options),
  /** 정해 볼까요? */
  site_home_closing_title_line2: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_closing_title_line2", inputs, options),
  /** 주소 */
  site_home_company_address_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_company_address_label", inputs, options),
  /** 대표 */
  site_home_company_ceo_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_company_ceo_label", inputs, options),
  /** 이메일 */
  site_home_company_email_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_company_email_label", inputs, options),
  /** 회사명 */
  site_home_company_name_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_company_name_label", inputs, options),
  /** 사업자등록번호 */
  site_home_company_registration_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_company_registration_label", inputs, options),
  /** 내 스마트폰에만 저장하면 자산 정보가 스마트폰 밖으로 나가지 않아요. 다른 기기에서도 보려면 클라우드 저장을 고르면 돼요. */
  site_home_fact_device_only_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_device_only_description", inputs, options),
  /** 자산 정보를 내 스마트폰에만 둘 수 있어요 */
  site_home_fact_device_only_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_device_only_title", inputs, options),
  /** 증권사 계좌에 연결하거나 종목을 추천하지 않아요. 사고파는 건 내가 판단해서 내 증권사 앱에서 해요. */
  site_home_fact_no_management_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_no_management_description", inputs, options),
  /** 자산 관리를 대신하지 않아요 */
  site_home_fact_no_management_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_no_management_title", inputs, options),
  /** 내 자산 정보를 광고에 쓰지 않고, 다른 회사에 팔거나 넘기지 않아요. */
  site_home_fact_no_other_use_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_no_other_use_description", inputs, options),
  /** 자산 정보를 다른 곳에 쓰지 않아요 */
  site_home_fact_no_other_use_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_no_other_use_title", inputs, options),
  /** 카카오·Apple 로그인에서 이름·이메일·프로필 사진을 받지 않고, 접속 IP와 기기 정보도 저장하지 않아요. */
  site_home_fact_no_personal_info_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_no_personal_info_description", inputs, options),
  /** 개인을 특정할 수 있는 정보를 활용하지 않아요 */
  site_home_fact_no_personal_info_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_fact_no_personal_info_title", inputs, options),
  /** 자산 관리를 대신하지 않고, 자산 정보를 다른 곳에 쓰지 않아요 */
  site_home_facts_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_facts_title", inputs, options),
  /** 개인정보처리방침 */
  site_home_footer_privacy: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_footer_privacy", inputs, options),
  /** 이용약관 */
  site_home_footer_terms: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_footer_terms", inputs, options),
  /** iPhone 앱이에요. Android는 준비하고 있어요. */
  site_home_get_app_note: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_get_app_note", inputs, options),
  /** 내 집 마련 1억원 */
  site_home_goal_example_house_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_house_goal", inputs, options),
  /** 내 집 마련 포트폴리오 */
  site_home_goal_example_house_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_house_name", inputs, options),
  /** 국내 주식 40% · 해외 주식 40% · 채권 20% */
  site_home_goal_example_house_standard: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_house_standard", inputs, options),
  /** 노후 자금 3억원 */
  site_home_goal_example_retirement_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_retirement_goal", inputs, options),
  /** 노후 포트폴리오 */
  site_home_goal_example_retirement_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_retirement_name", inputs, options),
  /** 주식 60% · 채권 40% */
  site_home_goal_example_retirement_standard: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_retirement_standard", inputs, options),
  /** 기준 {standard} */
  site_home_goal_example_standard: (inputs: { standard: CopyValue }, options?: CopyOptions): string =>
    copyText("site_home_goal_example_standard", inputs, options),
  /** 여행 자금 500만원 */
  site_home_goal_example_travel_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_travel_goal", inputs, options),
  /** 여행 포트폴리오 */
  site_home_goal_example_travel_name: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_travel_name", inputs, options),
  /** 주식 30% · 채권 70% */
  site_home_goal_example_travel_standard: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_goal_example_travel_standard", inputs, options),
  /** 자산마다 목표와 기준을 정하면, 지금 어디쯤인지 보여 주고 이룬 목표는 쌓여 가요. */
  site_home_hero_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_hero_description", inputs, options),
  /** 화분 세 개가 놓인 정원. 어린 묘목, 꽃이 피고 열매 맺은 나무, 막 돋은 고사리 새순이 있다 */
  site_home_hero_garden_alt: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_hero_garden_alt", inputs, options),
  /** 목표에 가까워질수록 식물이 자라요 */
  site_home_hero_garden_caption: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_hero_garden_caption", inputs, options),
  /** 내 자산의 목표를, */
  site_home_hero_title_line1: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_hero_title_line1", inputs, options),
  /** 내 기준대로 이뤄 가요 */
  site_home_hero_title_line2: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_hero_title_line2", inputs, options),
  /** 투자 포트폴리오마다 목표와 지킬 비중을 정하고 이뤄 가요. 지금 어디쯤인지 보여 주고, 비중이 기준에서 벗어나면 알려 주고, 이룬 목표는 눈에 보이게 쌓여요. */
  site_home_meta_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_meta_description", inputs, options),
  /** 씨드북 - 내 자산의 목표를, 내 기준대로 */
  site_home_meta_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_meta_title", inputs, options),
  /** 목표 달성 */
  site_home_record_example_done_label: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_done_label", inputs, options),
  /** 1,000만원 모으기 */
  site_home_record_example_fern_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_fern_goal", inputs, options),
  /** 투자 포트폴리오 · 1년 9개월 */
  site_home_record_example_fern_source: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_fern_source", inputs, options),
  /** 부모님 새 냉장고 사 드리기 */
  site_home_record_example_fern_wish: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_fern_wish", inputs, options),
  /** 3,000만원 모으기 */
  site_home_record_example_tree_goal: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_tree_goal", inputs, options),
  /** 투자 포트폴리오 · 2년 2개월 */
  site_home_record_example_tree_source: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_tree_source", inputs, options),
  /** 가족과 제주도 여행 가기 */
  site_home_record_example_tree_wish: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_tree_wish", inputs, options),
  /** ✓ 했어요 */
  site_home_record_example_wish_done: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_wish_done", inputs, options),
  /** 아직 */
  site_home_record_example_wish_not_yet: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_record_example_wish_not_yet", inputs, options),
  /** 여러 증권사에 나뉜 계좌와 보유 종목을 한 화면에 모아 봐요. */
  site_home_scope_accounts_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_scope_accounts_description", inputs, options),
  /** 투자 계좌 */
  site_home_scope_accounts_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_scope_accounts_title", inputs, options),
  /** 모을 금액과 자산을 나눌 비중을 정하고, 지금 어디쯤인지 봐요. */
  site_home_scope_portfolios_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_scope_portfolios_description", inputs, options),
  /** 포트폴리오 */
  site_home_scope_portfolios_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_scope_portfolios_title", inputs, options),
  /** 비중이 기준에서 벗어나면 알려 주고, 맞출 매수·매도 수량을 계산해요. */
  site_home_scope_rebalance_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_scope_rebalance_description", inputs, options),
  /** 비중 맞추기 */
  site_home_scope_rebalance_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_scope_rebalance_title", inputs, options),
  /** 씨드북으로 하는 일 */
  site_home_scope_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_scope_title", inputs, options),
  /** 정해 둔 기준을 지키기 어려웠다면 */
  site_home_step_check_before: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_check_before", inputs, options),
  /** 기준에서 벗어나면 기울고 ! 표시가 떠요 */
  site_home_step_check_caption: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_check_caption", inputs, options),
  /** 비중이 한쪽으로 쏠리면 바로 알 수 있어요. 기준으로 돌아가려면 무엇을 얼마나 사고팔면 되는지도 계산해 보여 줘요. */
  site_home_step_check_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_check_description", inputs, options),
  /** 같은 크기의 나무 두 그루. 왼쪽은 똑바로 서 있고, 오른쪽은 기울어진 채 ! 표시가 떠 있다 */
  site_home_step_check_garden_alt: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_check_garden_alt", inputs, options),
  /** 기준에서 벗어나면 알려 줘요 */
  site_home_step_check_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_check_title", inputs, options),
  /** 어떻게 모아야 할지 막막했다면 */
  site_home_step_goal_before: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_goal_before", inputs, options),
  /** 포트폴리오마다 목표와 비중을 정해요 */
  site_home_step_goal_caption: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_goal_caption", inputs, options),
  /** 이루고 싶은 목표를 정하고, 거기까지 가는 동안 지킬 기준을 함께 정해요. 여러 계좌에 나뉜 자산도 한 화면에 모아 봐요. */
  site_home_step_goal_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_goal_description", inputs, options),
  /** 목표와 기준부터 정해요 */
  site_home_step_goal_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_goal_title", inputs, options),
  /** 꾸준히 모아도 티가 나지 않았다면 */
  site_home_step_grow_before: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_grow_before", inputs, options),
  /** 목표에 다가간 만큼 씨앗이 새싹이 되고, 나무가 돼요. */
  site_home_step_grow_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_grow_description", inputs, options),
  /** 목표를 이뤘을 때 */
  site_home_step_grow_end: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_grow_end", inputs, options),
  /** 같은 식물의 다섯 모습이 한 줄로 서 있다. 왼쪽 씨앗부터 새싹, 묘목, 나무, 열매 맺은 나무까지 */
  site_home_step_grow_garden_alt: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_grow_garden_alt", inputs, options),
  /** 목표를 정했을 때 */
  site_home_step_grow_start: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_grow_start", inputs, options),
  /** 목표에 가까워질수록 식물이 자라요 */
  site_home_step_grow_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_grow_title", inputs, options),
  /** 목표를 이루고도 그냥 지나쳤다면 */
  site_home_step_record_before: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_record_before", inputs, options),
  /** 목표를 이루면 그 순간을 기념하고, 하고 싶었던 일을 해 보세요. */
  site_home_step_record_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_record_description", inputs, options),
  /** 이룬 목표는 기록으로 남아요 */
  site_home_step_record_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_step_record_title", inputs, options),
  /** 목표를 이뤄 가는 네 걸음 */
  site_home_steps_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_home_steps_title", inputs, options),
  /** {title} - 씨드북 */
  site_legal_meta_title: (inputs: { title: CopyValue }, options?: CopyOptions): string =>
    copyText("site_legal_meta_title", inputs, options),
  /** 투자 계좌 · 포트폴리오 · 리밸런싱 관리 도구 */
  site_meta_app_description: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_meta_app_description", inputs, options),
  /** 씨드북 - 자산 관리 */
  site_meta_app_title: (inputs?: Record<string, never>, options?: CopyOptions): string =>
    copyText("site_meta_app_title", inputs, options),
};

export type CopyKey = keyof typeof m;
