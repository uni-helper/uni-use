import type { MaybeComputedRef } from '../types'
import { unrefValue } from '../utils'

export interface UniShowToastOptions extends UniApp.ShowToastOptions {}
export type ShowToastOptions = MaybeComputedRef<UniShowToastOptions>
export type UseToastOptions = ShowToastOptions

/**
 * 返回一个函数。调用后显示消息提示框。
 *
 * https://uniapp.dcloud.net.cn/api/ui/prompt.html#showtoast
 */
export function useToast(options?: UseToastOptions) {
  /**
   * 显示消息提示框
   *
   * 返回一个函数。调用后隐藏这个提示框。
   *
   * https://uniapp.dcloud.net.cn/api/ui/prompt.html#showtoast
   *
   * https://uniapp.dcloud.net.cn/api/ui/prompt.html#hidetoast
   */
  return function showToast(newOptions?: ShowToastOptions) {
    uni.showToast(
      {
        ...unrefValue(options),
        ...unrefValue(newOptions),
      },
    )
    /**
     * 隐藏消息提示框
     *
     * https://uniapp.dcloud.net.cn/api/ui/prompt.html#hidetoast
     */
    return function hideToast() {
      return uni.hideToast()
    }
  }
}
