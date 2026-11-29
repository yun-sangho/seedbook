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
export type LocalizedString = import('../runtime.js').LocalizedString;
export type Common_CancelInputs = {};
export type Common_CloseInputs = {};
export type Common_ConfirmInputs = {};
export type Common_RetryInputs = {};
export type Notify_Repeat_DailyInputs = {};
export type Notify_Repeat_Every_DaysInputs = {
    days: NonNullable<unknown>;
};
export type Notify_Repeat_OnceInputs = {};
export type Settings_Backup_Check_FailedInputs = {};
export type Settings_Backup_Confirm_DescriptionInputs = {};
export type Settings_Backup_Confirm_TitleInputs = {};
export type Settings_Backup_Device_Save_FailedInputs = {};
export type Settings_Backup_Export_DetailInputs = {
    accounts: NonNullable<unknown>;
    portfolios: NonNullable<unknown>;
    rebalancings: NonNullable<unknown>;
};
export type Settings_Backup_Export_TitleInputs = {};
export type Settings_Backup_Import_DetailInputs = {};
export type Settings_Backup_Import_TitleInputs = {};
export type Settings_Backup_Load_Failed_TitleInputs = {};
export type Settings_Backup_Not_Backup_FileInputs = {};
export type Settings_Backup_OverwriteInputs = {};
export type Settings_Backup_Read_FailedInputs = {};
export type Settings_Backup_Restored_DescriptionInputs = {};
export type Settings_Backup_Restored_TitleInputs = {};
export type Settings_Backup_Save_FailedInputs = {};
export type Settings_Backup_Too_NewInputs = {};
export type Settings_Delete_AgreeInputs = {};
export type Settings_Delete_Notice_PlantsInputs = {};
export type Settings_Delete_Notice_RecordsInputs = {};
export type Settings_Delete_Notice_RejoinInputs = {};
export type Settings_Delete_TitleInputs = {
    name: NonNullable<unknown>;
};
export type Settings_Drift_By_Portfolio_SectionInputs = {};
export type Settings_Drift_IntroInputs = {};
export type Settings_Drift_Portfolio_DetailInputs = {
    rule: NonNullable<unknown>;
};
export type Settings_Drift_Repeat_SectionInputs = {};
export type Settings_Login_IntroInputs = {};
export type Settings_Login_LinkInputs = {};
export type Settings_Login_Link_LabelInputs = {
    provider: NonNullable<unknown>;
};
export type Settings_Login_LinkedInputs = {};
export type Settings_Login_Linked_Only_MethodInputs = {};
export type Settings_Login_Load_FailedInputs = {};
export type Settings_Login_LoadingInputs = {};
export type Settings_Login_Not_LinkedInputs = {};
export type Settings_Login_Reauth_TitleInputs = {};
export type Settings_Login_Sign_In_AgainInputs = {};
export type Settings_Login_UnlinkInputs = {};
export type Settings_Login_Unlink_ConfirmInputs = {};
export type Settings_Login_Unlink_Confirm_DescriptionInputs = {
    provider: NonNullable<unknown>;
};
export type Settings_Login_Unlink_Confirm_TitleInputs = {
    provider: NonNullable<unknown>;
};
export type Settings_Login_Unlink_Failed_TitleInputs = {};
export type Settings_Login_Unlink_LabelInputs = {
    provider: NonNullable<unknown>;
};
export type Settings_Login_UnlinkedInputs = {
    provider: NonNullable<unknown>;
};
export type Settings_Menu_Backup_DetailInputs = {};
export type Settings_Menu_Backup_TitleInputs = {};
export type Settings_Menu_Delete_AccountInputs = {};
export type Settings_Menu_Install_DetailInputs = {};
export type Settings_Menu_Install_Ios_DetailInputs = {};
export type Settings_Menu_Install_TitleInputs = {};
export type Settings_Menu_Legal_ChangesInputs = {
    date: NonNullable<unknown>;
};
export type Settings_Menu_Login_Methods_DetailInputs = {};
export type Settings_Menu_Login_Methods_TitleInputs = {};
export type Settings_Menu_Notifications_DetailInputs = {};
export type Settings_Menu_Notifications_Local_DetailInputs = {};
export type Settings_Menu_Notifications_TitleInputs = {};
export type Settings_Menu_Profile_EditInputs = {};
export type Settings_Menu_Section_AccountInputs = {};
export type Settings_Menu_Section_AppInputs = {};
export type Settings_Menu_Section_DataInputs = {};
export type Settings_Menu_Section_InfoInputs = {};
export type Settings_Menu_Sign_OutInputs = {};
export type Settings_Menu_Storage_TitleInputs = {};
export type Settings_Menu_TitleInputs = {};
export type Settings_Notifications_App_OnlyInputs = {};
export type Settings_Notifications_BlockedInputs = {};
export type Settings_Notifications_Blocked_In_AppInputs = {};
export type Settings_Notifications_Change_StorageInputs = {};
export type Settings_Notifications_Drift_DetailInputs = {};
export type Settings_Notifications_Drift_Portfolio_CountInputs = {
    total: NonNullable<unknown>;
    notified: NonNullable<unknown>;
};
export type Settings_Notifications_Drift_Rule_TitleInputs = {};
export type Settings_Notifications_Drift_SectionInputs = {};
export type Settings_Notifications_Drift_TitleInputs = {};
export type Settings_Notifications_Enable_DetailInputs = {};
export type Settings_Notifications_Enable_TitleInputs = {};
export type Settings_Notifications_FooterInputs = {
    quietStart: NonNullable<unknown>;
    quietEnd: NonNullable<unknown>;
};
export type Settings_Notifications_Goal_DetailInputs = {};
export type Settings_Notifications_Goal_SectionInputs = {};
export type Settings_Notifications_Goal_TitleInputs = {};
export type Settings_Notifications_Local_NoticeInputs = {};
export type Settings_Notifications_Open_Phone_SettingsInputs = {};
export type Settings_Notifications_Rebalancing_DetailInputs = {
    days: NonNullable<unknown>;
};
export type Settings_Notifications_Rebalancing_SectionInputs = {};
export type Settings_Notifications_Rebalancing_TitleInputs = {};
export type Settings_Notifications_TitleInputs = {};
export type Settings_Profile_TitleInputs = {};
export type Settings_Storage_Cloud_DetailInputs = {};
export type Settings_Storage_Cloud_TitleInputs = {};
export type Settings_Storage_Last_SyncInputs = {
    time: NonNullable<unknown>;
};
export type Settings_Storage_Last_Sync_NoneInputs = {};
export type Settings_Storage_Local_DetailInputs = {};
export type Settings_Storage_Local_TitleInputs = {};
export type Settings_Storage_Moving_To_CloudInputs = {};
export type Settings_Storage_Moving_To_LocalInputs = {};
export type Settings_Storage_Separate_NoticeInputs = {
    notice: NonNullable<unknown>;
};
export type Settings_Storage_Switch_Failed_TitleInputs = {};
export type Settings_Storage_To_Cloud_ConfirmInputs = {};
export type Settings_Storage_To_Cloud_DescriptionInputs = {};
export type Settings_Storage_To_Cloud_TitleInputs = {};
export type Settings_Storage_To_Local_ConfirmInputs = {};
export type Settings_Storage_To_Local_DescriptionInputs = {};
export type Settings_Storage_To_Local_TitleInputs = {};
export type Settings_Theme_DarkInputs = {};
export type Settings_Theme_LightInputs = {};
export type Settings_Theme_SystemInputs = {};
export type Settings_Theme_System_DetailInputs = {};
export type Settings_Theme_TitleInputs = {};
export type Settings_Version_BetaInputs = {};
export type Settings_Version_BuildInputs = {
    build: NonNullable<unknown>;
};
export type Settings_Version_TitleInputs = {
    version: NonNullable<unknown>;
};
export declare const common_cancel: (inputs: Common_CancelInputs) => LocalizedString;
export declare const common_close: (inputs: Common_CloseInputs) => LocalizedString;
export declare const common_confirm: (inputs: Common_ConfirmInputs) => LocalizedString;
export declare const common_retry: (inputs: Common_RetryInputs) => LocalizedString;
export declare const notify_repeat_daily: (inputs: Notify_Repeat_DailyInputs) => LocalizedString;
export declare const notify_repeat_every_days: (inputs: Notify_Repeat_Every_DaysInputs) => LocalizedString;
export declare const notify_repeat_once: (inputs: Notify_Repeat_OnceInputs) => LocalizedString;
export declare const settings_backup_check_failed: (inputs: Settings_Backup_Check_FailedInputs) => LocalizedString;
export declare const settings_backup_confirm_description: (inputs: Settings_Backup_Confirm_DescriptionInputs) => LocalizedString;
export declare const settings_backup_confirm_title: (inputs: Settings_Backup_Confirm_TitleInputs) => LocalizedString;
export declare const settings_backup_device_save_failed: (inputs: Settings_Backup_Device_Save_FailedInputs) => LocalizedString;
export declare const settings_backup_export_detail: (inputs: Settings_Backup_Export_DetailInputs) => LocalizedString;
export declare const settings_backup_export_title: (inputs: Settings_Backup_Export_TitleInputs) => LocalizedString;
export declare const settings_backup_import_detail: (inputs: Settings_Backup_Import_DetailInputs) => LocalizedString;
export declare const settings_backup_import_title: (inputs: Settings_Backup_Import_TitleInputs) => LocalizedString;
export declare const settings_backup_load_failed_title: (inputs: Settings_Backup_Load_Failed_TitleInputs) => LocalizedString;
export declare const settings_backup_not_backup_file: (inputs: Settings_Backup_Not_Backup_FileInputs) => LocalizedString;
export declare const settings_backup_overwrite: (inputs: Settings_Backup_OverwriteInputs) => LocalizedString;
export declare const settings_backup_read_failed: (inputs: Settings_Backup_Read_FailedInputs) => LocalizedString;
export declare const settings_backup_restored_description: (inputs: Settings_Backup_Restored_DescriptionInputs) => LocalizedString;
export declare const settings_backup_restored_title: (inputs: Settings_Backup_Restored_TitleInputs) => LocalizedString;
export declare const settings_backup_save_failed: (inputs: Settings_Backup_Save_FailedInputs) => LocalizedString;
export declare const settings_backup_too_new: (inputs: Settings_Backup_Too_NewInputs) => LocalizedString;
export declare const settings_delete_agree: (inputs: Settings_Delete_AgreeInputs) => LocalizedString;
export declare const settings_delete_notice_plants: (inputs: Settings_Delete_Notice_PlantsInputs) => LocalizedString;
export declare const settings_delete_notice_records: (inputs: Settings_Delete_Notice_RecordsInputs) => LocalizedString;
export declare const settings_delete_notice_rejoin: (inputs: Settings_Delete_Notice_RejoinInputs) => LocalizedString;
export declare const settings_delete_title: (inputs: Settings_Delete_TitleInputs) => LocalizedString;
export declare const settings_drift_by_portfolio_section: (inputs: Settings_Drift_By_Portfolio_SectionInputs) => LocalizedString;
export declare const settings_drift_intro: (inputs: Settings_Drift_IntroInputs) => LocalizedString;
export declare const settings_drift_portfolio_detail: (inputs: Settings_Drift_Portfolio_DetailInputs) => LocalizedString;
export declare const settings_drift_repeat_section: (inputs: Settings_Drift_Repeat_SectionInputs) => LocalizedString;
export declare const settings_login_intro: (inputs: Settings_Login_IntroInputs) => LocalizedString;
export declare const settings_login_link: (inputs: Settings_Login_LinkInputs) => LocalizedString;
export declare const settings_login_link_label: (inputs: Settings_Login_Link_LabelInputs) => LocalizedString;
export declare const settings_login_linked: (inputs: Settings_Login_LinkedInputs) => LocalizedString;
export declare const settings_login_linked_only_method: (inputs: Settings_Login_Linked_Only_MethodInputs) => LocalizedString;
export declare const settings_login_load_failed: (inputs: Settings_Login_Load_FailedInputs) => LocalizedString;
export declare const settings_login_loading: (inputs: Settings_Login_LoadingInputs) => LocalizedString;
export declare const settings_login_not_linked: (inputs: Settings_Login_Not_LinkedInputs) => LocalizedString;
export declare const settings_login_reauth_title: (inputs: Settings_Login_Reauth_TitleInputs) => LocalizedString;
export declare const settings_login_sign_in_again: (inputs: Settings_Login_Sign_In_AgainInputs) => LocalizedString;
export declare const settings_login_unlink: (inputs: Settings_Login_UnlinkInputs) => LocalizedString;
export declare const settings_login_unlink_confirm: (inputs: Settings_Login_Unlink_ConfirmInputs) => LocalizedString;
export declare const settings_login_unlink_confirm_description: (inputs: Settings_Login_Unlink_Confirm_DescriptionInputs) => LocalizedString;
export declare const settings_login_unlink_confirm_title: (inputs: Settings_Login_Unlink_Confirm_TitleInputs) => LocalizedString;
export declare const settings_login_unlink_failed_title: (inputs: Settings_Login_Unlink_Failed_TitleInputs) => LocalizedString;
export declare const settings_login_unlink_label: (inputs: Settings_Login_Unlink_LabelInputs) => LocalizedString;
export declare const settings_login_unlinked: (inputs: Settings_Login_UnlinkedInputs) => LocalizedString;
export declare const settings_menu_backup_detail: (inputs: Settings_Menu_Backup_DetailInputs) => LocalizedString;
export declare const settings_menu_backup_title: (inputs: Settings_Menu_Backup_TitleInputs) => LocalizedString;
export declare const settings_menu_delete_account: (inputs: Settings_Menu_Delete_AccountInputs) => LocalizedString;
export declare const settings_menu_install_detail: (inputs: Settings_Menu_Install_DetailInputs) => LocalizedString;
export declare const settings_menu_install_ios_detail: (inputs: Settings_Menu_Install_Ios_DetailInputs) => LocalizedString;
export declare const settings_menu_install_title: (inputs: Settings_Menu_Install_TitleInputs) => LocalizedString;
export declare const settings_menu_legal_changes: (inputs: Settings_Menu_Legal_ChangesInputs) => LocalizedString;
export declare const settings_menu_login_methods_detail: (inputs: Settings_Menu_Login_Methods_DetailInputs) => LocalizedString;
export declare const settings_menu_login_methods_title: (inputs: Settings_Menu_Login_Methods_TitleInputs) => LocalizedString;
export declare const settings_menu_notifications_detail: (inputs: Settings_Menu_Notifications_DetailInputs) => LocalizedString;
export declare const settings_menu_notifications_local_detail: (inputs: Settings_Menu_Notifications_Local_DetailInputs) => LocalizedString;
export declare const settings_menu_notifications_title: (inputs: Settings_Menu_Notifications_TitleInputs) => LocalizedString;
export declare const settings_menu_profile_edit: (inputs: Settings_Menu_Profile_EditInputs) => LocalizedString;
export declare const settings_menu_section_account: (inputs: Settings_Menu_Section_AccountInputs) => LocalizedString;
export declare const settings_menu_section_app: (inputs: Settings_Menu_Section_AppInputs) => LocalizedString;
export declare const settings_menu_section_data: (inputs: Settings_Menu_Section_DataInputs) => LocalizedString;
export declare const settings_menu_section_info: (inputs: Settings_Menu_Section_InfoInputs) => LocalizedString;
export declare const settings_menu_sign_out: (inputs: Settings_Menu_Sign_OutInputs) => LocalizedString;
export declare const settings_menu_storage_title: (inputs: Settings_Menu_Storage_TitleInputs) => LocalizedString;
export declare const settings_menu_title: (inputs: Settings_Menu_TitleInputs) => LocalizedString;
export declare const settings_notifications_app_only: (inputs: Settings_Notifications_App_OnlyInputs) => LocalizedString;
export declare const settings_notifications_blocked: (inputs: Settings_Notifications_BlockedInputs) => LocalizedString;
export declare const settings_notifications_blocked_in_app: (inputs: Settings_Notifications_Blocked_In_AppInputs) => LocalizedString;
export declare const settings_notifications_change_storage: (inputs: Settings_Notifications_Change_StorageInputs) => LocalizedString;
export declare const settings_notifications_drift_detail: (inputs: Settings_Notifications_Drift_DetailInputs) => LocalizedString;
export declare const settings_notifications_drift_portfolio_count: (inputs: Settings_Notifications_Drift_Portfolio_CountInputs) => LocalizedString;
export declare const settings_notifications_drift_rule_title: (inputs: Settings_Notifications_Drift_Rule_TitleInputs) => LocalizedString;
export declare const settings_notifications_drift_section: (inputs: Settings_Notifications_Drift_SectionInputs) => LocalizedString;
export declare const settings_notifications_drift_title: (inputs: Settings_Notifications_Drift_TitleInputs) => LocalizedString;
export declare const settings_notifications_enable_detail: (inputs: Settings_Notifications_Enable_DetailInputs) => LocalizedString;
export declare const settings_notifications_enable_title: (inputs: Settings_Notifications_Enable_TitleInputs) => LocalizedString;
export declare const settings_notifications_footer: (inputs: Settings_Notifications_FooterInputs) => LocalizedString;
export declare const settings_notifications_goal_detail: (inputs: Settings_Notifications_Goal_DetailInputs) => LocalizedString;
export declare const settings_notifications_goal_section: (inputs: Settings_Notifications_Goal_SectionInputs) => LocalizedString;
export declare const settings_notifications_goal_title: (inputs: Settings_Notifications_Goal_TitleInputs) => LocalizedString;
export declare const settings_notifications_local_notice: (inputs: Settings_Notifications_Local_NoticeInputs) => LocalizedString;
export declare const settings_notifications_open_phone_settings: (inputs: Settings_Notifications_Open_Phone_SettingsInputs) => LocalizedString;
export declare const settings_notifications_rebalancing_detail: (inputs: Settings_Notifications_Rebalancing_DetailInputs) => LocalizedString;
export declare const settings_notifications_rebalancing_section: (inputs: Settings_Notifications_Rebalancing_SectionInputs) => LocalizedString;
export declare const settings_notifications_rebalancing_title: (inputs: Settings_Notifications_Rebalancing_TitleInputs) => LocalizedString;
export declare const settings_notifications_title: (inputs: Settings_Notifications_TitleInputs) => LocalizedString;
export declare const settings_profile_title: (inputs: Settings_Profile_TitleInputs) => LocalizedString;
export declare const settings_storage_cloud_detail: (inputs: Settings_Storage_Cloud_DetailInputs) => LocalizedString;
export declare const settings_storage_cloud_title: (inputs: Settings_Storage_Cloud_TitleInputs) => LocalizedString;
export declare const settings_storage_last_sync: (inputs: Settings_Storage_Last_SyncInputs) => LocalizedString;
export declare const settings_storage_last_sync_none: (inputs: Settings_Storage_Last_Sync_NoneInputs) => LocalizedString;
export declare const settings_storage_local_detail: (inputs: Settings_Storage_Local_DetailInputs) => LocalizedString;
export declare const settings_storage_local_title: (inputs: Settings_Storage_Local_TitleInputs) => LocalizedString;
export declare const settings_storage_moving_to_cloud: (inputs: Settings_Storage_Moving_To_CloudInputs) => LocalizedString;
export declare const settings_storage_moving_to_local: (inputs: Settings_Storage_Moving_To_LocalInputs) => LocalizedString;
export declare const settings_storage_separate_notice: (inputs: Settings_Storage_Separate_NoticeInputs) => LocalizedString;
export declare const settings_storage_switch_failed_title: (inputs: Settings_Storage_Switch_Failed_TitleInputs) => LocalizedString;
export declare const settings_storage_to_cloud_confirm: (inputs: Settings_Storage_To_Cloud_ConfirmInputs) => LocalizedString;
export declare const settings_storage_to_cloud_description: (inputs: Settings_Storage_To_Cloud_DescriptionInputs) => LocalizedString;
export declare const settings_storage_to_cloud_title: (inputs: Settings_Storage_To_Cloud_TitleInputs) => LocalizedString;
export declare const settings_storage_to_local_confirm: (inputs: Settings_Storage_To_Local_ConfirmInputs) => LocalizedString;
export declare const settings_storage_to_local_description: (inputs: Settings_Storage_To_Local_DescriptionInputs) => LocalizedString;
export declare const settings_storage_to_local_title: (inputs: Settings_Storage_To_Local_TitleInputs) => LocalizedString;
export declare const settings_theme_dark: (inputs: Settings_Theme_DarkInputs) => LocalizedString;
export declare const settings_theme_light: (inputs: Settings_Theme_LightInputs) => LocalizedString;
export declare const settings_theme_system: (inputs: Settings_Theme_SystemInputs) => LocalizedString;
export declare const settings_theme_system_detail: (inputs: Settings_Theme_System_DetailInputs) => LocalizedString;
export declare const settings_theme_title: (inputs: Settings_Theme_TitleInputs) => LocalizedString;
export declare const settings_version_beta: (inputs: Settings_Version_BetaInputs) => LocalizedString;
export declare const settings_version_build: (inputs: Settings_Version_BuildInputs) => LocalizedString;
export declare const settings_version_title: (inputs: Settings_Version_TitleInputs) => LocalizedString;
