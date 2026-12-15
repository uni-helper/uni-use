import type { Ref } from 'vue'
import type { UniAppXApi, UniAppXInfo } from '../uni-app-x'
import { readonly, ref } from 'vue'
import { tryOnScopeDispose } from '../tryOnScopeDispose'

/**
 * 响应式的暗黑主题偏好
 *
 * 主题来源按顺序取：
 * 1. uni-app-x 的 App 端：`getDeviceInfo().osTheme`
 * 2. uni-app-x 的 Web 和小程序：`getAppBaseInfo().hostTheme`
 * 3. uni-app：`getSystemInfoSync().osTheme`
 *
 * https://zh.uniapp.dcloud.io/api/system/theme.html
 *
 * https://uniapp.dcloud.net.cn/tutorial/darkmode.html
 */
export function usePreferredDark(): Readonly<Ref<boolean>> {
  const device = uni.getDeviceInfo() as UniAppXInfo
  // 前一个来源缺失或为空字符串时，才读下一个。避免多余调用。
  const prefersDark = ref((device.osTheme || uni.getAppBaseInfo().hostTheme || uni.getSystemInfoSync().osTheme) === 'dark')

  const api = uni as unknown as UniAppXApi

  // uni-app-x 的 App 端
  if (api.onOsThemeChange) {
    const id = api.onOsThemeChange(({ osTheme }) => {
      prefersDark.value = osTheme === 'dark'
    })
    tryOnScopeDispose(() => api.offOsThemeChange?.(id))
  }
  // uni-app-x 的 Web 和小程序
  else if (api.onHostThemeChange) {
    const id = api.onHostThemeChange(({ hostTheme }) => {
      prefersDark.value = hostTheme === 'dark'
    })
    tryOnScopeDispose(() => api.offHostThemeChange?.(id))
  }
  else {
    const callback = ({ theme }: UniApp.OnThemeChangeCallbackResult): void => {
      prefersDark.value = theme === 'dark'
    }
    uni.onThemeChange(callback)
    tryOnScopeDispose(() => uni.offThemeChange?.(callback))
  }

  return readonly(prefersDark)
}
