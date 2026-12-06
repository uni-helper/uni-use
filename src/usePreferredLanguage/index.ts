import type { Ref } from 'vue'
import type { UniAppXInfo } from '../uni-app-x'
import { readonly, ref } from 'vue'
import { tryOnScopeDispose } from '../tryOnScopeDispose'

/**
 * 响应式的语言偏好
 *
 * uni-app-x 的 App 端不支持 `getLocale`。此处改用 `getDeviceInfo().osLanguage`。该字段没有变更事件。
 *
 * https://uniapp.dcloud.net.cn/api/ui/locale.html
 *
 * https://uniapp.dcloud.net.cn/tutorial/i18n
 */
export function usePreferredLanguage(): Readonly<Ref<string>> {
  const osLanguage = (uni.getDeviceInfo() as UniAppXInfo).osLanguage
  const locale = ref(osLanguage || uni.getLocale())

  if (osLanguage) {
    return readonly(locale)
  }

  const callback = (result: UniApp.OnLocaleChangeCallbackResult): void => {
    locale.value = result.locale ?? locale.value
  }
  uni.onLocaleChange(callback)
  tryOnScopeDispose(() => {
    // @ts-expect-error no types
    if (uni.offLocaleChange) {
      // @ts-expect-error no types
      uni.offLocaleChange(callback)
    }
  })

  return readonly(locale)
}
