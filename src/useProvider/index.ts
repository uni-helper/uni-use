import type { MaybeComputedRef } from '../types'
import { unrefValue } from '../utils'

export interface UniGetProviderOptions extends UniApp.GetProviderOptions {}
export type GetProviderOptions = MaybeComputedRef<UniGetProviderOptions>
export type UseProviderOptions = GetProviderOptions

/**
 * 返回一个函数。调用后获取服务供应商。
 *
 * https://uniapp.dcloud.net.cn/api/plugins/provider?id=getprovider
 */
export function useProvider(options?: UseProviderOptions) {
  /**
   * 获取服务供应商
   *
   * https://uniapp.dcloud.net.cn/api/plugins/provider?id=getprovider
   */
  return function getProvider(newOptions?: GetProviderOptions) {
    // uni-app-x 只在 App 端实现 getProvider。
    if (typeof (uni as Partial<Uni>).getProvider !== 'function') {
      throw new TypeError('uni.getProvider is not supported on this platform')
    }

    return uni.getProvider({
      service: 'oauth',
      ...unrefValue(options),
      ...unrefValue(newOptions),
    })
  }
}
