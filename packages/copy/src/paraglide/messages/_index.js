/* eslint-disable */
import { getLocale, experimentalStaticLocale } from "../runtime.js"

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
import * as __ko from "./ko.js"
/**

* @param {Common_CancelInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const common_cancel = /** @type {((inputs?: Common_CancelInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Common_CancelInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.common_cancel(inputs)
});
/**

* @param {Common_CloseInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const common_close = /** @type {((inputs?: Common_CloseInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Common_CloseInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.common_close(inputs)
});
/**

* @param {Common_ConfirmInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const common_confirm = /** @type {((inputs?: Common_ConfirmInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Common_ConfirmInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.common_confirm(inputs)
});
/**

* @param {Common_RetryInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const common_retry = /** @type {((inputs?: Common_RetryInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Common_RetryInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.common_retry(inputs)
});
/**

* @param {Notify_Repeat_DailyInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const notify_repeat_daily = /** @type {((inputs?: Notify_Repeat_DailyInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Notify_Repeat_DailyInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.notify_repeat_daily(inputs)
});
/**

* @param {Notify_Repeat_Every_DaysInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const notify_repeat_every_days = /** @type {((inputs: Notify_Repeat_Every_DaysInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Notify_Repeat_Every_DaysInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.notify_repeat_every_days(inputs)
});
/**

* @param {Notify_Repeat_OnceInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const notify_repeat_once = /** @type {((inputs?: Notify_Repeat_OnceInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Notify_Repeat_OnceInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.notify_repeat_once(inputs)
});
/**

* @param {Settings_Backup_Check_FailedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_check_failed = /** @type {((inputs?: Settings_Backup_Check_FailedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Check_FailedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_check_failed(inputs)
});
/**

* @param {Settings_Backup_Confirm_DescriptionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_confirm_description = /** @type {((inputs?: Settings_Backup_Confirm_DescriptionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Confirm_DescriptionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_confirm_description(inputs)
});
/**

* @param {Settings_Backup_Confirm_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_confirm_title = /** @type {((inputs?: Settings_Backup_Confirm_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Confirm_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_confirm_title(inputs)
});
/**

* @param {Settings_Backup_Device_Save_FailedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_device_save_failed = /** @type {((inputs?: Settings_Backup_Device_Save_FailedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Device_Save_FailedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_device_save_failed(inputs)
});
/**

* @param {Settings_Backup_Export_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_export_detail = /** @type {((inputs: Settings_Backup_Export_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Export_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_export_detail(inputs)
});
/**

* @param {Settings_Backup_Export_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_export_title = /** @type {((inputs?: Settings_Backup_Export_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Export_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_export_title(inputs)
});
/**

* @param {Settings_Backup_Import_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_import_detail = /** @type {((inputs?: Settings_Backup_Import_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Import_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_import_detail(inputs)
});
/**

* @param {Settings_Backup_Import_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_import_title = /** @type {((inputs?: Settings_Backup_Import_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Import_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_import_title(inputs)
});
/**

* @param {Settings_Backup_Load_Failed_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_load_failed_title = /** @type {((inputs?: Settings_Backup_Load_Failed_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Load_Failed_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_load_failed_title(inputs)
});
/**

* @param {Settings_Backup_Not_Backup_FileInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_not_backup_file = /** @type {((inputs?: Settings_Backup_Not_Backup_FileInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Not_Backup_FileInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_not_backup_file(inputs)
});
/**

* @param {Settings_Backup_OverwriteInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_overwrite = /** @type {((inputs?: Settings_Backup_OverwriteInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_OverwriteInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_overwrite(inputs)
});
/**

* @param {Settings_Backup_Read_FailedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_read_failed = /** @type {((inputs?: Settings_Backup_Read_FailedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Read_FailedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_read_failed(inputs)
});
/**

* @param {Settings_Backup_Restored_DescriptionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_restored_description = /** @type {((inputs?: Settings_Backup_Restored_DescriptionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Restored_DescriptionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_restored_description(inputs)
});
/**

* @param {Settings_Backup_Restored_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_restored_title = /** @type {((inputs?: Settings_Backup_Restored_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Restored_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_restored_title(inputs)
});
/**

* @param {Settings_Backup_Save_FailedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_save_failed = /** @type {((inputs?: Settings_Backup_Save_FailedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Save_FailedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_save_failed(inputs)
});
/**

* @param {Settings_Backup_Too_NewInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_backup_too_new = /** @type {((inputs?: Settings_Backup_Too_NewInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Backup_Too_NewInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_backup_too_new(inputs)
});
/**

* @param {Settings_Delete_AgreeInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_delete_agree = /** @type {((inputs?: Settings_Delete_AgreeInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Delete_AgreeInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_delete_agree(inputs)
});
/**

* @param {Settings_Delete_Notice_PlantsInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_delete_notice_plants = /** @type {((inputs?: Settings_Delete_Notice_PlantsInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Delete_Notice_PlantsInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_delete_notice_plants(inputs)
});
/**

* @param {Settings_Delete_Notice_RecordsInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_delete_notice_records = /** @type {((inputs?: Settings_Delete_Notice_RecordsInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Delete_Notice_RecordsInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_delete_notice_records(inputs)
});
/**

* @param {Settings_Delete_Notice_RejoinInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_delete_notice_rejoin = /** @type {((inputs?: Settings_Delete_Notice_RejoinInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Delete_Notice_RejoinInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_delete_notice_rejoin(inputs)
});
/**

* @param {Settings_Delete_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_delete_title = /** @type {((inputs: Settings_Delete_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Delete_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_delete_title(inputs)
});
/**

* @param {Settings_Drift_By_Portfolio_SectionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_drift_by_portfolio_section = /** @type {((inputs?: Settings_Drift_By_Portfolio_SectionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Drift_By_Portfolio_SectionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_drift_by_portfolio_section(inputs)
});
/**

* @param {Settings_Drift_IntroInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_drift_intro = /** @type {((inputs?: Settings_Drift_IntroInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Drift_IntroInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_drift_intro(inputs)
});
/**

* @param {Settings_Drift_Portfolio_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_drift_portfolio_detail = /** @type {((inputs: Settings_Drift_Portfolio_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Drift_Portfolio_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_drift_portfolio_detail(inputs)
});
/**

* @param {Settings_Drift_Repeat_SectionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_drift_repeat_section = /** @type {((inputs?: Settings_Drift_Repeat_SectionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Drift_Repeat_SectionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_drift_repeat_section(inputs)
});
/**

* @param {Settings_Login_IntroInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_intro = /** @type {((inputs?: Settings_Login_IntroInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_IntroInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_intro(inputs)
});
/**

* @param {Settings_Login_LinkInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_link = /** @type {((inputs?: Settings_Login_LinkInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_LinkInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_link(inputs)
});
/**

* @param {Settings_Login_Link_LabelInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_link_label = /** @type {((inputs: Settings_Login_Link_LabelInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Link_LabelInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_link_label(inputs)
});
/**

* @param {Settings_Login_LinkedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_linked = /** @type {((inputs?: Settings_Login_LinkedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_LinkedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_linked(inputs)
});
/**

* @param {Settings_Login_Linked_Only_MethodInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_linked_only_method = /** @type {((inputs?: Settings_Login_Linked_Only_MethodInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Linked_Only_MethodInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_linked_only_method(inputs)
});
/**

* @param {Settings_Login_Load_FailedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_load_failed = /** @type {((inputs?: Settings_Login_Load_FailedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Load_FailedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_load_failed(inputs)
});
/**

* @param {Settings_Login_LoadingInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_loading = /** @type {((inputs?: Settings_Login_LoadingInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_LoadingInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_loading(inputs)
});
/**

* @param {Settings_Login_Not_LinkedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_not_linked = /** @type {((inputs?: Settings_Login_Not_LinkedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Not_LinkedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_not_linked(inputs)
});
/**

* @param {Settings_Login_Reauth_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_reauth_title = /** @type {((inputs?: Settings_Login_Reauth_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Reauth_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_reauth_title(inputs)
});
/**

* @param {Settings_Login_Sign_In_AgainInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_sign_in_again = /** @type {((inputs?: Settings_Login_Sign_In_AgainInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Sign_In_AgainInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_sign_in_again(inputs)
});
/**

* @param {Settings_Login_UnlinkInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_unlink = /** @type {((inputs?: Settings_Login_UnlinkInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_UnlinkInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_unlink(inputs)
});
/**

* @param {Settings_Login_Unlink_ConfirmInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_unlink_confirm = /** @type {((inputs?: Settings_Login_Unlink_ConfirmInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Unlink_ConfirmInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_unlink_confirm(inputs)
});
/**

* @param {Settings_Login_Unlink_Confirm_DescriptionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_unlink_confirm_description = /** @type {((inputs: Settings_Login_Unlink_Confirm_DescriptionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Unlink_Confirm_DescriptionInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_unlink_confirm_description(inputs)
});
/**

* @param {Settings_Login_Unlink_Confirm_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_unlink_confirm_title = /** @type {((inputs: Settings_Login_Unlink_Confirm_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Unlink_Confirm_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_unlink_confirm_title(inputs)
});
/**

* @param {Settings_Login_Unlink_Failed_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_unlink_failed_title = /** @type {((inputs?: Settings_Login_Unlink_Failed_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Unlink_Failed_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_unlink_failed_title(inputs)
});
/**

* @param {Settings_Login_Unlink_LabelInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_unlink_label = /** @type {((inputs: Settings_Login_Unlink_LabelInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_Unlink_LabelInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_unlink_label(inputs)
});
/**

* @param {Settings_Login_UnlinkedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_login_unlinked = /** @type {((inputs: Settings_Login_UnlinkedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Login_UnlinkedInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_login_unlinked(inputs)
});
/**

* @param {Settings_Menu_Backup_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_backup_detail = /** @type {((inputs?: Settings_Menu_Backup_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Backup_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_backup_detail(inputs)
});
/**

* @param {Settings_Menu_Backup_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_backup_title = /** @type {((inputs?: Settings_Menu_Backup_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Backup_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_backup_title(inputs)
});
/**

* @param {Settings_Menu_Delete_AccountInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_delete_account = /** @type {((inputs?: Settings_Menu_Delete_AccountInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Delete_AccountInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_delete_account(inputs)
});
/**

* @param {Settings_Menu_Install_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_install_detail = /** @type {((inputs?: Settings_Menu_Install_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Install_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_install_detail(inputs)
});
/**

* @param {Settings_Menu_Install_Ios_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_install_ios_detail = /** @type {((inputs?: Settings_Menu_Install_Ios_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Install_Ios_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_install_ios_detail(inputs)
});
/**

* @param {Settings_Menu_Install_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_install_title = /** @type {((inputs?: Settings_Menu_Install_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Install_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_install_title(inputs)
});
/**

* @param {Settings_Menu_Legal_ChangesInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_legal_changes = /** @type {((inputs: Settings_Menu_Legal_ChangesInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Legal_ChangesInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_legal_changes(inputs)
});
/**

* @param {Settings_Menu_Login_Methods_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_login_methods_detail = /** @type {((inputs?: Settings_Menu_Login_Methods_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Login_Methods_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_login_methods_detail(inputs)
});
/**

* @param {Settings_Menu_Login_Methods_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_login_methods_title = /** @type {((inputs?: Settings_Menu_Login_Methods_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Login_Methods_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_login_methods_title(inputs)
});
/**

* @param {Settings_Menu_Notifications_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_notifications_detail = /** @type {((inputs?: Settings_Menu_Notifications_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Notifications_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_notifications_detail(inputs)
});
/**

* @param {Settings_Menu_Notifications_Local_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_notifications_local_detail = /** @type {((inputs?: Settings_Menu_Notifications_Local_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Notifications_Local_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_notifications_local_detail(inputs)
});
/**

* @param {Settings_Menu_Notifications_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_notifications_title = /** @type {((inputs?: Settings_Menu_Notifications_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Notifications_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_notifications_title(inputs)
});
/**

* @param {Settings_Menu_Profile_EditInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_profile_edit = /** @type {((inputs?: Settings_Menu_Profile_EditInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Profile_EditInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_profile_edit(inputs)
});
/**

* @param {Settings_Menu_Section_AccountInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_section_account = /** @type {((inputs?: Settings_Menu_Section_AccountInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Section_AccountInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_section_account(inputs)
});
/**

* @param {Settings_Menu_Section_AppInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_section_app = /** @type {((inputs?: Settings_Menu_Section_AppInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Section_AppInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_section_app(inputs)
});
/**

* @param {Settings_Menu_Section_DataInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_section_data = /** @type {((inputs?: Settings_Menu_Section_DataInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Section_DataInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_section_data(inputs)
});
/**

* @param {Settings_Menu_Section_InfoInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_section_info = /** @type {((inputs?: Settings_Menu_Section_InfoInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Section_InfoInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_section_info(inputs)
});
/**

* @param {Settings_Menu_Sign_OutInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_sign_out = /** @type {((inputs?: Settings_Menu_Sign_OutInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Sign_OutInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_sign_out(inputs)
});
/**

* @param {Settings_Menu_Storage_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_storage_title = /** @type {((inputs?: Settings_Menu_Storage_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_Storage_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_storage_title(inputs)
});
/**

* @param {Settings_Menu_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_menu_title = /** @type {((inputs?: Settings_Menu_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Menu_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_menu_title(inputs)
});
/**

* @param {Settings_Notifications_App_OnlyInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_app_only = /** @type {((inputs?: Settings_Notifications_App_OnlyInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_App_OnlyInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_app_only(inputs)
});
/**

* @param {Settings_Notifications_BlockedInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_blocked = /** @type {((inputs?: Settings_Notifications_BlockedInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_BlockedInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_blocked(inputs)
});
/**

* @param {Settings_Notifications_Blocked_In_AppInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_blocked_in_app = /** @type {((inputs?: Settings_Notifications_Blocked_In_AppInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Blocked_In_AppInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_blocked_in_app(inputs)
});
/**

* @param {Settings_Notifications_Change_StorageInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_change_storage = /** @type {((inputs?: Settings_Notifications_Change_StorageInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Change_StorageInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_change_storage(inputs)
});
/**

* @param {Settings_Notifications_Drift_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_drift_detail = /** @type {((inputs?: Settings_Notifications_Drift_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Drift_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_drift_detail(inputs)
});
/**

* @param {Settings_Notifications_Drift_Portfolio_CountInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_drift_portfolio_count = /** @type {((inputs: Settings_Notifications_Drift_Portfolio_CountInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Drift_Portfolio_CountInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_drift_portfolio_count(inputs)
});
/**

* @param {Settings_Notifications_Drift_Rule_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_drift_rule_title = /** @type {((inputs?: Settings_Notifications_Drift_Rule_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Drift_Rule_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_drift_rule_title(inputs)
});
/**

* @param {Settings_Notifications_Drift_SectionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_drift_section = /** @type {((inputs?: Settings_Notifications_Drift_SectionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Drift_SectionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_drift_section(inputs)
});
/**

* @param {Settings_Notifications_Drift_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_drift_title = /** @type {((inputs?: Settings_Notifications_Drift_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Drift_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_drift_title(inputs)
});
/**

* @param {Settings_Notifications_Enable_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_enable_detail = /** @type {((inputs?: Settings_Notifications_Enable_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Enable_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_enable_detail(inputs)
});
/**

* @param {Settings_Notifications_Enable_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_enable_title = /** @type {((inputs?: Settings_Notifications_Enable_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Enable_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_enable_title(inputs)
});
/**

* @param {Settings_Notifications_FooterInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_footer = /** @type {((inputs: Settings_Notifications_FooterInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_FooterInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_footer(inputs)
});
/**

* @param {Settings_Notifications_Goal_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_goal_detail = /** @type {((inputs?: Settings_Notifications_Goal_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Goal_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_goal_detail(inputs)
});
/**

* @param {Settings_Notifications_Goal_SectionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_goal_section = /** @type {((inputs?: Settings_Notifications_Goal_SectionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Goal_SectionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_goal_section(inputs)
});
/**

* @param {Settings_Notifications_Goal_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_goal_title = /** @type {((inputs?: Settings_Notifications_Goal_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Goal_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_goal_title(inputs)
});
/**

* @param {Settings_Notifications_Local_NoticeInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_local_notice = /** @type {((inputs?: Settings_Notifications_Local_NoticeInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Local_NoticeInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_local_notice(inputs)
});
/**

* @param {Settings_Notifications_Open_Phone_SettingsInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_open_phone_settings = /** @type {((inputs?: Settings_Notifications_Open_Phone_SettingsInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Open_Phone_SettingsInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_open_phone_settings(inputs)
});
/**

* @param {Settings_Notifications_Rebalancing_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_rebalancing_detail = /** @type {((inputs: Settings_Notifications_Rebalancing_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Rebalancing_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_rebalancing_detail(inputs)
});
/**

* @param {Settings_Notifications_Rebalancing_SectionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_rebalancing_section = /** @type {((inputs?: Settings_Notifications_Rebalancing_SectionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Rebalancing_SectionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_rebalancing_section(inputs)
});
/**

* @param {Settings_Notifications_Rebalancing_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_rebalancing_title = /** @type {((inputs?: Settings_Notifications_Rebalancing_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_Rebalancing_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_rebalancing_title(inputs)
});
/**

* @param {Settings_Notifications_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_notifications_title = /** @type {((inputs?: Settings_Notifications_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Notifications_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_notifications_title(inputs)
});
/**

* @param {Settings_Profile_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_profile_title = /** @type {((inputs?: Settings_Profile_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Profile_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_profile_title(inputs)
});
/**

* @param {Settings_Storage_Cloud_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_cloud_detail = /** @type {((inputs?: Settings_Storage_Cloud_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Cloud_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_cloud_detail(inputs)
});
/**

* @param {Settings_Storage_Cloud_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_cloud_title = /** @type {((inputs?: Settings_Storage_Cloud_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Cloud_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_cloud_title(inputs)
});
/**

* @param {Settings_Storage_Last_SyncInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_last_sync = /** @type {((inputs: Settings_Storage_Last_SyncInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Last_SyncInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_last_sync(inputs)
});
/**

* @param {Settings_Storage_Last_Sync_NoneInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_last_sync_none = /** @type {((inputs?: Settings_Storage_Last_Sync_NoneInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Last_Sync_NoneInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_last_sync_none(inputs)
});
/**

* @param {Settings_Storage_Local_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_local_detail = /** @type {((inputs?: Settings_Storage_Local_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Local_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_local_detail(inputs)
});
/**

* @param {Settings_Storage_Local_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_local_title = /** @type {((inputs?: Settings_Storage_Local_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Local_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_local_title(inputs)
});
/**

* @param {Settings_Storage_Moving_To_CloudInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_moving_to_cloud = /** @type {((inputs?: Settings_Storage_Moving_To_CloudInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Moving_To_CloudInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_moving_to_cloud(inputs)
});
/**

* @param {Settings_Storage_Moving_To_LocalInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_moving_to_local = /** @type {((inputs?: Settings_Storage_Moving_To_LocalInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Moving_To_LocalInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_moving_to_local(inputs)
});
/**

* @param {Settings_Storage_Separate_NoticeInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_separate_notice = /** @type {((inputs: Settings_Storage_Separate_NoticeInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Separate_NoticeInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_separate_notice(inputs)
});
/**

* @param {Settings_Storage_Switch_Failed_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_switch_failed_title = /** @type {((inputs?: Settings_Storage_Switch_Failed_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_Switch_Failed_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_switch_failed_title(inputs)
});
/**

* @param {Settings_Storage_To_Cloud_ConfirmInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_to_cloud_confirm = /** @type {((inputs?: Settings_Storage_To_Cloud_ConfirmInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_To_Cloud_ConfirmInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_to_cloud_confirm(inputs)
});
/**

* @param {Settings_Storage_To_Cloud_DescriptionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_to_cloud_description = /** @type {((inputs?: Settings_Storage_To_Cloud_DescriptionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_To_Cloud_DescriptionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_to_cloud_description(inputs)
});
/**

* @param {Settings_Storage_To_Cloud_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_to_cloud_title = /** @type {((inputs?: Settings_Storage_To_Cloud_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_To_Cloud_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_to_cloud_title(inputs)
});
/**

* @param {Settings_Storage_To_Local_ConfirmInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_to_local_confirm = /** @type {((inputs?: Settings_Storage_To_Local_ConfirmInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_To_Local_ConfirmInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_to_local_confirm(inputs)
});
/**

* @param {Settings_Storage_To_Local_DescriptionInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_to_local_description = /** @type {((inputs?: Settings_Storage_To_Local_DescriptionInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_To_Local_DescriptionInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_to_local_description(inputs)
});
/**

* @param {Settings_Storage_To_Local_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_storage_to_local_title = /** @type {((inputs?: Settings_Storage_To_Local_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Storage_To_Local_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_storage_to_local_title(inputs)
});
/**

* @param {Settings_Theme_DarkInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_theme_dark = /** @type {((inputs?: Settings_Theme_DarkInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Theme_DarkInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_theme_dark(inputs)
});
/**

* @param {Settings_Theme_LightInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_theme_light = /** @type {((inputs?: Settings_Theme_LightInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Theme_LightInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_theme_light(inputs)
});
/**

* @param {Settings_Theme_SystemInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_theme_system = /** @type {((inputs?: Settings_Theme_SystemInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Theme_SystemInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_theme_system(inputs)
});
/**

* @param {Settings_Theme_System_DetailInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_theme_system_detail = /** @type {((inputs?: Settings_Theme_System_DetailInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Theme_System_DetailInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_theme_system_detail(inputs)
});
/**

* @param {Settings_Theme_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_theme_title = /** @type {((inputs?: Settings_Theme_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Theme_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_theme_title(inputs)
});
/**

* @param {Settings_Version_BetaInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_version_beta = /** @type {((inputs?: Settings_Version_BetaInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Version_BetaInputs, { locale?: "ko" }, {}>} */ ((inputs = {}, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_version_beta(inputs)
});
/**

* @param {Settings_Version_BuildInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_version_build = /** @type {((inputs: Settings_Version_BuildInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Version_BuildInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_version_build(inputs)
});
/**

* @param {Settings_Version_TitleInputs} inputs
* @param {{ locale?: "ko" }} options
* @returns {LocalizedString}
*/
export const settings_version_title = /** @type {((inputs: Settings_Version_TitleInputs, options?: { locale?: "ko" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settings_Version_TitleInputs, { locale?: "ko" }, {}>} */ ((inputs, options = {}) => {
	experimentalStaticLocale ?? options.locale ?? getLocale()
	return __ko.settings_version_title(inputs)
});