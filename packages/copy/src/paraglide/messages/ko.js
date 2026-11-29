/* eslint-disable */
/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */
/** @typedef {{}} Common_CancelInputs */
/** @typedef {{}} Common_CloseInputs */
/** @typedef {{}} Common_ConfirmInputs */
/** @typedef {{}} Common_RetryInputs */
/** @typedef {{}} Notify_Repeat_DailyInputs */
/** @typedef {{ days: NonNullable<unknown> }} Notify_Repeat_Every_DaysInputs */
/** @typedef {{}} Notify_Repeat_OnceInputs */
/** @typedef {{}} Settings_Backup_Check_FailedInputs */
/** @typedef {{}} Settings_Backup_Confirm_DescriptionInputs */
/** @typedef {{}} Settings_Backup_Confirm_TitleInputs */
/** @typedef {{}} Settings_Backup_Device_Save_FailedInputs */
/** @typedef {{ accounts: NonNullable<unknown>, portfolios: NonNullable<unknown>, rebalancings: NonNullable<unknown> }} Settings_Backup_Export_DetailInputs */
/** @typedef {{}} Settings_Backup_Export_TitleInputs */
/** @typedef {{}} Settings_Backup_Import_DetailInputs */
/** @typedef {{}} Settings_Backup_Import_TitleInputs */
/** @typedef {{}} Settings_Backup_Load_Failed_TitleInputs */
/** @typedef {{}} Settings_Backup_Not_Backup_FileInputs */
/** @typedef {{}} Settings_Backup_OverwriteInputs */
/** @typedef {{}} Settings_Backup_Read_FailedInputs */
/** @typedef {{}} Settings_Backup_Restored_DescriptionInputs */
/** @typedef {{}} Settings_Backup_Restored_TitleInputs */
/** @typedef {{}} Settings_Backup_Save_FailedInputs */
/** @typedef {{}} Settings_Backup_Too_NewInputs */
/** @typedef {{}} Settings_Delete_AgreeInputs */
/** @typedef {{}} Settings_Delete_Notice_PlantsInputs */
/** @typedef {{}} Settings_Delete_Notice_RecordsInputs */
/** @typedef {{}} Settings_Delete_Notice_RejoinInputs */
/** @typedef {{ name: NonNullable<unknown> }} Settings_Delete_TitleInputs */
/** @typedef {{}} Settings_Drift_By_Portfolio_SectionInputs */
/** @typedef {{}} Settings_Drift_IntroInputs */
/** @typedef {{ rule: NonNullable<unknown> }} Settings_Drift_Portfolio_DetailInputs */
/** @typedef {{}} Settings_Drift_Repeat_SectionInputs */
/** @typedef {{}} Settings_Login_IntroInputs */
/** @typedef {{}} Settings_Login_LinkInputs */
/** @typedef {{ provider: NonNullable<unknown> }} Settings_Login_Link_LabelInputs */
/** @typedef {{}} Settings_Login_LinkedInputs */
/** @typedef {{}} Settings_Login_Linked_Only_MethodInputs */
/** @typedef {{}} Settings_Login_Load_FailedInputs */
/** @typedef {{}} Settings_Login_LoadingInputs */
/** @typedef {{}} Settings_Login_Not_LinkedInputs */
/** @typedef {{}} Settings_Login_Reauth_TitleInputs */
/** @typedef {{}} Settings_Login_Sign_In_AgainInputs */
/** @typedef {{}} Settings_Login_UnlinkInputs */
/** @typedef {{}} Settings_Login_Unlink_ConfirmInputs */
/** @typedef {{ provider: NonNullable<unknown> }} Settings_Login_Unlink_Confirm_DescriptionInputs */
/** @typedef {{ provider: NonNullable<unknown> }} Settings_Login_Unlink_Confirm_TitleInputs */
/** @typedef {{}} Settings_Login_Unlink_Failed_TitleInputs */
/** @typedef {{ provider: NonNullable<unknown> }} Settings_Login_Unlink_LabelInputs */
/** @typedef {{ provider: NonNullable<unknown> }} Settings_Login_UnlinkedInputs */
/** @typedef {{}} Settings_Menu_Backup_DetailInputs */
/** @typedef {{}} Settings_Menu_Backup_TitleInputs */
/** @typedef {{}} Settings_Menu_Delete_AccountInputs */
/** @typedef {{}} Settings_Menu_Install_DetailInputs */
/** @typedef {{}} Settings_Menu_Install_Ios_DetailInputs */
/** @typedef {{}} Settings_Menu_Install_TitleInputs */
/** @typedef {{ date: NonNullable<unknown> }} Settings_Menu_Legal_ChangesInputs */
/** @typedef {{}} Settings_Menu_Login_Methods_DetailInputs */
/** @typedef {{}} Settings_Menu_Login_Methods_TitleInputs */
/** @typedef {{}} Settings_Menu_Notifications_DetailInputs */
/** @typedef {{}} Settings_Menu_Notifications_Local_DetailInputs */
/** @typedef {{}} Settings_Menu_Notifications_TitleInputs */
/** @typedef {{}} Settings_Menu_Profile_EditInputs */
/** @typedef {{}} Settings_Menu_Section_AccountInputs */
/** @typedef {{}} Settings_Menu_Section_AppInputs */
/** @typedef {{}} Settings_Menu_Section_DataInputs */
/** @typedef {{}} Settings_Menu_Section_InfoInputs */
/** @typedef {{}} Settings_Menu_Sign_OutInputs */
/** @typedef {{}} Settings_Menu_Storage_TitleInputs */
/** @typedef {{}} Settings_Menu_TitleInputs */
/** @typedef {{}} Settings_Notifications_App_OnlyInputs */
/** @typedef {{}} Settings_Notifications_BlockedInputs */
/** @typedef {{}} Settings_Notifications_Blocked_In_AppInputs */
/** @typedef {{}} Settings_Notifications_Change_StorageInputs */
/** @typedef {{}} Settings_Notifications_Drift_DetailInputs */
/** @typedef {{ total: NonNullable<unknown>, notified: NonNullable<unknown> }} Settings_Notifications_Drift_Portfolio_CountInputs */
/** @typedef {{}} Settings_Notifications_Drift_Rule_TitleInputs */
/** @typedef {{}} Settings_Notifications_Drift_SectionInputs */
/** @typedef {{}} Settings_Notifications_Drift_TitleInputs */
/** @typedef {{}} Settings_Notifications_Enable_DetailInputs */
/** @typedef {{}} Settings_Notifications_Enable_TitleInputs */
/** @typedef {{ quietStart: NonNullable<unknown>, quietEnd: NonNullable<unknown> }} Settings_Notifications_FooterInputs */
/** @typedef {{}} Settings_Notifications_Goal_DetailInputs */
/** @typedef {{}} Settings_Notifications_Goal_SectionInputs */
/** @typedef {{}} Settings_Notifications_Goal_TitleInputs */
/** @typedef {{}} Settings_Notifications_Local_NoticeInputs */
/** @typedef {{}} Settings_Notifications_Open_Phone_SettingsInputs */
/** @typedef {{ days: NonNullable<unknown> }} Settings_Notifications_Rebalancing_DetailInputs */
/** @typedef {{}} Settings_Notifications_Rebalancing_SectionInputs */
/** @typedef {{}} Settings_Notifications_Rebalancing_TitleInputs */
/** @typedef {{}} Settings_Notifications_TitleInputs */
/** @typedef {{}} Settings_Profile_TitleInputs */
/** @typedef {{}} Settings_Storage_Cloud_DetailInputs */
/** @typedef {{}} Settings_Storage_Cloud_TitleInputs */
/** @typedef {{ time: NonNullable<unknown> }} Settings_Storage_Last_SyncInputs */
/** @typedef {{}} Settings_Storage_Last_Sync_NoneInputs */
/** @typedef {{}} Settings_Storage_Local_DetailInputs */
/** @typedef {{}} Settings_Storage_Local_TitleInputs */
/** @typedef {{}} Settings_Storage_Moving_To_CloudInputs */
/** @typedef {{}} Settings_Storage_Moving_To_LocalInputs */
/** @typedef {{ notice: NonNullable<unknown> }} Settings_Storage_Separate_NoticeInputs */
/** @typedef {{}} Settings_Storage_Switch_Failed_TitleInputs */
/** @typedef {{}} Settings_Storage_To_Cloud_ConfirmInputs */
/** @typedef {{}} Settings_Storage_To_Cloud_DescriptionInputs */
/** @typedef {{}} Settings_Storage_To_Cloud_TitleInputs */
/** @typedef {{}} Settings_Storage_To_Local_ConfirmInputs */
/** @typedef {{}} Settings_Storage_To_Local_DescriptionInputs */
/** @typedef {{}} Settings_Storage_To_Local_TitleInputs */
/** @typedef {{}} Settings_Theme_DarkInputs */
/** @typedef {{}} Settings_Theme_LightInputs */
/** @typedef {{}} Settings_Theme_SystemInputs */
/** @typedef {{}} Settings_Theme_System_DetailInputs */
/** @typedef {{}} Settings_Theme_TitleInputs */
/** @typedef {{}} Settings_Version_BetaInputs */
/** @typedef {{ build: NonNullable<unknown> }} Settings_Version_BuildInputs */
/** @typedef {{ version: NonNullable<unknown> }} Settings_Version_TitleInputs */


export const common_cancel = /** @type {(inputs: Common_CancelInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`취소`)
};

export const common_close = /** @type {(inputs: Common_CloseInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`닫기`)
};

export const common_confirm = /** @type {(inputs: Common_ConfirmInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`확인`)
};

export const common_retry = /** @type {(inputs: Common_RetryInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`다시 시도`)
};

export const notify_repeat_daily = /** @type {(inputs: Notify_Repeat_DailyInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`매일`)
};

export const notify_repeat_every_days = /** @type {(inputs: Notify_Repeat_Every_DaysInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.days}일마다`)
};

export const notify_repeat_once = /** @type {(inputs: Notify_Repeat_OnceInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`반복 안 함`)
};

export const settings_backup_check_failed = /** @type {(inputs: Settings_Backup_Check_FailedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`파일을 확인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.`)
};

export const settings_backup_confirm_description = /** @type {(inputs: Settings_Backup_Confirm_DescriptionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`파일에 담긴 항목은 지금 데이터를 덮어써요. 필요하면 먼저 내보내기로 백업해 두세요.`)
};

export const settings_backup_confirm_title = /** @type {(inputs: Settings_Backup_Confirm_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`데이터를 가져올까요?`)
};

export const settings_backup_device_save_failed = /** @type {(inputs: Settings_Backup_Device_Save_FailedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.`)
};

export const settings_backup_export_detail = /** @type {(inputs: Settings_Backup_Export_DetailInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`계좌 ${i?.accounts} · 포트폴리오 ${i?.portfolios} · 리밸런싱 ${i?.rebalancings}개를 JSON 파일로 저장해요`)
};

export const settings_backup_export_title = /** @type {(inputs: Settings_Backup_Export_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`데이터 내보내기`)
};

export const settings_backup_import_detail = /** @type {(inputs: Settings_Backup_Import_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`내보낸 JSON 파일의 항목으로 지금 데이터를 바꿔요`)
};

export const settings_backup_import_title = /** @type {(inputs: Settings_Backup_Import_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`데이터 가져오기`)
};

export const settings_backup_load_failed_title = /** @type {(inputs: Settings_Backup_Load_Failed_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`불러오지 못했어요`)
};

export const settings_backup_not_backup_file = /** @type {(inputs: Settings_Backup_Not_Backup_FileInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`씨드북에서 내보낸 데이터 파일이 아니에요.`)
};

export const settings_backup_overwrite = /** @type {(inputs: Settings_Backup_OverwriteInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`덮어쓰기`)
};

export const settings_backup_read_failed = /** @type {(inputs: Settings_Backup_Read_FailedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`파일을 읽지 못했어요. 내보낸 JSON 파일인지 확인해 주세요.`)
};

export const settings_backup_restored_description = /** @type {(inputs: Settings_Backup_Restored_DescriptionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`확인을 누르면 화면을 새로 불러와요.`)
};

export const settings_backup_restored_title = /** @type {(inputs: Settings_Backup_Restored_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`데이터를 불러왔어요`)
};

export const settings_backup_save_failed = /** @type {(inputs: Settings_Backup_Save_FailedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`데이터를 저장하지 못했어요. 다시 시도해 주세요.`)
};

export const settings_backup_too_new = /** @type {(inputs: Settings_Backup_Too_NewInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`더 새 버전의 앱에서 내보낸 파일이에요. 앱을 업데이트한 뒤 불러오세요.`)
};

export const settings_delete_agree = /** @type {(inputs: Settings_Delete_AgreeInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`안내 내용을 확인했어요`)
};

export const settings_delete_notice_plants = /** @type {(inputs: Settings_Delete_Notice_PlantsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`키운 식물과 프로필(아바타·닉네임)도 함께 지워져요`)
};

export const settings_delete_notice_records = /** @type {(inputs: Settings_Delete_Notice_RecordsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`계좌·포트폴리오·리밸런싱 기록과 설정이 서버와 이 기기에서 모두 지워지고 되돌릴 수 없어요`)
};

export const settings_delete_notice_rejoin = /** @type {(inputs: Settings_Delete_Notice_RejoinInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`같은 로그인 수단으로 다시 가입하면 새 계정으로 시작해요`)
};

export const settings_delete_title = /** @type {(inputs: Settings_Delete_TitleInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.name}님, 탈퇴하기 전에 확인해 주세요`)
};

export const settings_drift_by_portfolio_section = /** @type {(inputs: Settings_Drift_By_Portfolio_SectionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`포트폴리오별`)
};

export const settings_drift_intro = /** @type {(inputs: Settings_Drift_IntroInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`기준을 벗어난 날 장이 끝나면 알려요.`)
};

export const settings_drift_portfolio_detail = /** @type {(inputs: Settings_Drift_Portfolio_DetailInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.rule} 넘게 벗어나면`)
};

export const settings_drift_repeat_section = /** @type {(inputs: Settings_Drift_Repeat_SectionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림 반복`)
};

export const settings_login_intro = /** @type {(inputs: Settings_Login_IntroInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`여러 로그인 수단을 연결해 두면 어느 쪽으로 로그인해도 같은 계정이에요. 연결하지 않은 수단으로 로그인하면 새 계정이 만들어지고 데이터가 따로 저장돼요.`)
};

export const settings_login_link = /** @type {(inputs: Settings_Login_LinkInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`연결`)
};

export const settings_login_link_label = /** @type {(inputs: Settings_Login_Link_LabelInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.provider} 연결`)
};

export const settings_login_linked = /** @type {(inputs: Settings_Login_LinkedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`연결됨`)
};

export const settings_login_linked_only_method = /** @type {(inputs: Settings_Login_Linked_Only_MethodInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`연결됨 · 하나뿐인 로그인 수단은 해제할 수 없어요`)
};

export const settings_login_load_failed = /** @type {(inputs: Settings_Login_Load_FailedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`로그인 수단을 불러오지 못했어요.`)
};

export const settings_login_loading = /** @type {(inputs: Settings_Login_LoadingInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`로그인 수단을 불러오는 중`)
};

export const settings_login_not_linked = /** @type {(inputs: Settings_Login_Not_LinkedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`연결 안 됨`)
};

export const settings_login_reauth_title = /** @type {(inputs: Settings_Login_Reauth_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`다시 로그인이 필요해요`)
};

export const settings_login_sign_in_again = /** @type {(inputs: Settings_Login_Sign_In_AgainInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`다시 로그인`)
};

export const settings_login_unlink = /** @type {(inputs: Settings_Login_UnlinkInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`해제`)
};

export const settings_login_unlink_confirm = /** @type {(inputs: Settings_Login_Unlink_ConfirmInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`해제하기`)
};

export const settings_login_unlink_confirm_description = /** @type {(inputs: Settings_Login_Unlink_Confirm_DescriptionInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`해제하면 ${i?.provider}로 이 계정에 로그인할 수 없어요. 연결해 둔 다른 수단으로 로그인해 주세요.`)
};

export const settings_login_unlink_confirm_title = /** @type {(inputs: Settings_Login_Unlink_Confirm_TitleInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.provider} 연결을 해제할까요?`)
};

export const settings_login_unlink_failed_title = /** @type {(inputs: Settings_Login_Unlink_Failed_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`해제하지 못했어요`)
};

export const settings_login_unlink_label = /** @type {(inputs: Settings_Login_Unlink_LabelInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.provider} 연결 해제`)
};

export const settings_login_unlinked = /** @type {(inputs: Settings_Login_UnlinkedInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.provider} 연결을 해제했어요.`)
};

export const settings_menu_backup_detail = /** @type {(inputs: Settings_Menu_Backup_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`내보내기, 가져오기`)
};

export const settings_menu_backup_title = /** @type {(inputs: Settings_Menu_Backup_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`백업`)
};

export const settings_menu_delete_account = /** @type {(inputs: Settings_Menu_Delete_AccountInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`탈퇴하기`)
};

export const settings_menu_install_detail = /** @type {(inputs: Settings_Menu_Install_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`앱처럼 전체 화면으로 바로 열 수 있어요`)
};

export const settings_menu_install_ios_detail = /** @type {(inputs: Settings_Menu_Install_Ios_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Safari 하단 공유 버튼 → '홈 화면에 추가'를 눌러주세요`)
};

export const settings_menu_install_title = /** @type {(inputs: Settings_Menu_Install_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`홈 화면에 앱 설치`)
};

export const settings_menu_legal_changes = /** @type {(inputs: Settings_Menu_Legal_ChangesInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.date}부터 바뀌어요`)
};

export const settings_menu_login_methods_detail = /** @type {(inputs: Settings_Menu_Login_Methods_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`다른 로그인 수단을 같은 계정에 연결해요`)
};

export const settings_menu_login_methods_title = /** @type {(inputs: Settings_Menu_Login_Methods_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`로그인 수단`)
};

export const settings_menu_notifications_detail = /** @type {(inputs: Settings_Menu_Notifications_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`목표 도달, 기준 벗어남, 리밸런싱`)
};

export const settings_menu_notifications_local_detail = /** @type {(inputs: Settings_Menu_Notifications_Local_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`클라우드에 저장할 때 받을 수 있어요`)
};

export const settings_menu_notifications_title = /** @type {(inputs: Settings_Menu_Notifications_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림`)
};

export const settings_menu_profile_edit = /** @type {(inputs: Settings_Menu_Profile_EditInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`아바타·닉네임 바꾸기`)
};

export const settings_menu_section_account = /** @type {(inputs: Settings_Menu_Section_AccountInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`계정`)
};

export const settings_menu_section_app = /** @type {(inputs: Settings_Menu_Section_AppInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`앱`)
};

export const settings_menu_section_data = /** @type {(inputs: Settings_Menu_Section_DataInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`데이터`)
};

export const settings_menu_section_info = /** @type {(inputs: Settings_Menu_Section_InfoInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`정보`)
};

export const settings_menu_sign_out = /** @type {(inputs: Settings_Menu_Sign_OutInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`로그아웃`)
};

export const settings_menu_storage_title = /** @type {(inputs: Settings_Menu_Storage_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`저장 위치`)
};

export const settings_menu_title = /** @type {(inputs: Settings_Menu_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`설정`)
};

export const settings_notifications_app_only = /** @type {(inputs: Settings_Notifications_App_OnlyInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림은 씨드북 앱에서 받을 수 있어요.`)
};

export const settings_notifications_blocked = /** @type {(inputs: Settings_Notifications_BlockedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림이 꺼져 있어요. 휴대폰 설정 → 씨드북 → 알림에서 허용해 주세요.`)
};

export const settings_notifications_blocked_in_app = /** @type {(inputs: Settings_Notifications_Blocked_In_AppInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`휴대폰에서 씨드북 알림이 꺼져 있어요. 켜야 아래 알림을 받을 수 있어요.`)
};

export const settings_notifications_change_storage = /** @type {(inputs: Settings_Notifications_Change_StorageInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`저장 위치 바꾸기`)
};

export const settings_notifications_drift_detail = /** @type {(inputs: Settings_Notifications_Drift_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`기준을 벗어난 날 장이 끝나면 알려요`)
};

export const settings_notifications_drift_portfolio_count = /** @type {(inputs: Settings_Notifications_Drift_Portfolio_CountInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`포트폴리오 ${i?.total}개 중 ${i?.notified}개`)
};

export const settings_notifications_drift_rule_title = /** @type {(inputs: Settings_Notifications_Drift_Rule_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림 기준`)
};

export const settings_notifications_drift_section = /** @type {(inputs: Settings_Notifications_Drift_SectionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`포트폴리오`)
};

export const settings_notifications_drift_title = /** @type {(inputs: Settings_Notifications_Drift_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`기준을 벗어났을 때`)
};

export const settings_notifications_enable_detail = /** @type {(inputs: Settings_Notifications_Enable_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`허용하면 아래에서 고른 알림을 받아요`)
};

export const settings_notifications_enable_title = /** @type {(inputs: Settings_Notifications_Enable_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림 켜기`)
};

export const settings_notifications_footer = /** @type {(inputs: Settings_Notifications_FooterInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`평일 장 마감 뒤 종가로 계산해서 알려요. 하루에 한 번만, 여러 개면 묶어서 보내요. 밤 ${i?.quietStart}시부터 아침 ${i?.quietEnd}시까지는 보내지 않아요. 알림 설정은 이 계정의 모든 기기에 적용돼요.`)
};

export const settings_notifications_goal_detail = /** @type {(inputs: Settings_Notifications_Goal_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`평가금액이 다음 목표에 닿으면 알려요`)
};

export const settings_notifications_goal_section = /** @type {(inputs: Settings_Notifications_Goal_SectionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`목표`)
};

export const settings_notifications_goal_title = /** @type {(inputs: Settings_Notifications_Goal_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`목표에 닿았을 때`)
};

export const settings_notifications_local_notice = /** @type {(inputs: Settings_Notifications_Local_NoticeInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림은 클라우드에 저장할 때 받을 수 있어요. 서버가 장 마감 뒤 종가로 계산해서 알려 드려요.`)
};

export const settings_notifications_open_phone_settings = /** @type {(inputs: Settings_Notifications_Open_Phone_SettingsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`휴대폰 설정 열기`)
};

export const settings_notifications_rebalancing_detail = /** @type {(inputs: Settings_Notifications_Rebalancing_DetailInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`시작하고 ${i?.days}일이 지나도 남아 있으면 알려요`)
};

export const settings_notifications_rebalancing_section = /** @type {(inputs: Settings_Notifications_Rebalancing_SectionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`리밸런싱`)
};

export const settings_notifications_rebalancing_title = /** @type {(inputs: Settings_Notifications_Rebalancing_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`할 일이 남았을 때`)
};

export const settings_notifications_title = /** @type {(inputs: Settings_Notifications_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`알림 설정`)
};

export const settings_profile_title = /** @type {(inputs: Settings_Profile_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`프로필`)
};

export const settings_storage_cloud_detail = /** @type {(inputs: Settings_Storage_Cloud_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`같은 계정이면 어느 기기에서든 같은 데이터를 봐요`)
};

export const settings_storage_cloud_title = /** @type {(inputs: Settings_Storage_Cloud_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`클라우드에 저장`)
};

export const settings_storage_last_sync = /** @type {(inputs: Settings_Storage_Last_SyncInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`마지막 동기화: ${i?.time}`)
};

export const settings_storage_last_sync_none = /** @type {(inputs: Settings_Storage_Last_Sync_NoneInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`마지막 동기화: 아직 없어요`)
};

export const settings_storage_local_detail = /** @type {(inputs: Settings_Storage_Local_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`이 기기에만 두고 다른 기기와 맞추지 않아요`)
};

export const settings_storage_local_title = /** @type {(inputs: Settings_Storage_Local_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`이 기기에만 저장`)
};

export const settings_storage_moving_to_cloud = /** @type {(inputs: Settings_Storage_Moving_To_CloudInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`클라우드로 옮기는 중`)
};

export const settings_storage_moving_to_local = /** @type {(inputs: Settings_Storage_Moving_To_LocalInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`이 기기로 옮기는 중`)
};

export const settings_storage_separate_notice = /** @type {(inputs: Settings_Storage_Separate_NoticeInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.notice}. 클라우드에 저장하면 어디서든 같은 데이터를 볼 수 있어요.`)
};

export const settings_storage_switch_failed_title = /** @type {(inputs: Settings_Storage_Switch_Failed_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`저장 위치를 바꾸지 못했어요`)
};

export const settings_storage_to_cloud_confirm = /** @type {(inputs: Settings_Storage_To_Cloud_ConfirmInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`클라우드로 바꾸기`)
};

export const settings_storage_to_cloud_description = /** @type {(inputs: Settings_Storage_To_Cloud_DescriptionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`이 기기의 데이터를 클라우드에 올려요. 클라우드에 있던 데이터와 합쳐지고 지워지는 항목은 없어요. 같은 항목은 이 기기의 내용으로 맞춰요.`)
};

export const settings_storage_to_cloud_title = /** @type {(inputs: Settings_Storage_To_Cloud_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`클라우드 저장으로 바꿀까요?`)
};

export const settings_storage_to_local_confirm = /** @type {(inputs: Settings_Storage_To_Local_ConfirmInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`이 기기로 바꾸기`)
};

export const settings_storage_to_local_description = /** @type {(inputs: Settings_Storage_To_Local_DescriptionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`클라우드 데이터를 이 기기로 받아요. 이 기기의 데이터와 합쳐지고 지워지는 항목은 없어요. 같은 항목은 이 기기의 내용을 유지해요.`)
};

export const settings_storage_to_local_title = /** @type {(inputs: Settings_Storage_To_Local_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`이 기기에만 저장할까요?`)
};

export const settings_theme_dark = /** @type {(inputs: Settings_Theme_DarkInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`어둡게`)
};

export const settings_theme_light = /** @type {(inputs: Settings_Theme_LightInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`밝게`)
};

export const settings_theme_system = /** @type {(inputs: Settings_Theme_SystemInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`기기 설정에 맞추기`)
};

export const settings_theme_system_detail = /** @type {(inputs: Settings_Theme_System_DetailInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`기기가 어두운 모드면 어둡게 보여요`)
};

export const settings_theme_title = /** @type {(inputs: Settings_Theme_TitleInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`화면 모드`)
};

export const settings_version_beta = /** @type {(inputs: Settings_Version_BetaInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`베타 업데이트 받는 중`)
};

export const settings_version_build = /** @type {(inputs: Settings_Version_BuildInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`빌드 ${i?.build}`)
};

export const settings_version_title = /** @type {(inputs: Settings_Version_TitleInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`버전 ${i?.version}`)
};