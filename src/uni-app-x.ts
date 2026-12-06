/**
 * uni-app-x 新增、`@dcloudio/types` 尚未声明的字段和方法
 *
 * 只在运行时判断后调用。非 uni-app-x 平台不会进入这些分支。
 */

/** `uni.getDeviceInfo` 和 `uni.getAppBaseInfo` 在 uni-app-x 新增的字段 */
export interface UniAppXInfo {
  /** 系统主题。仅 App 支持。 */
  osTheme?: string
  /** 系统语言。App 4.18 起支持。 */
  osLanguage?: string
}

export interface UniAppXApi {
  /** 监听系统主题变化。返回用于注销的 id。 */
  onOsThemeChange?: (callback: (result: { osTheme: string }) => void) => number
  offOsThemeChange?: (id: number) => void
  /** 监听宿主主题变化。返回用于注销的 id。 */
  onHostThemeChange?: (callback: (result: { hostTheme: string }) => void) => number
  offHostThemeChange?: (id: number) => void
}
