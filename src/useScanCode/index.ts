import type { MaybeComputedRef } from '../types'
import { unrefValue } from '../utils'

export interface UniScanCodeOptions extends UniApp.ScanCodeOptions {}
export type ScanCodeOptions = MaybeComputedRef<UniScanCodeOptions>
export type UseScanCodeOptions = ScanCodeOptions

/**
 * 返回一个函数。调用后打开扫码界面。
 *
 * https://uniapp.dcloud.net.cn/api/system/barcode?id=scancode
 */
export function useScanCode(options?: UseScanCodeOptions) {
  /**
   * 打开扫码界面
   *
   * https://uniapp.dcloud.net.cn/api/system/barcode?id=scancode
   */
  return function scanCode(newOptions?: ScanCodeOptions) {
    return uni.scanCode({
      ...unrefValue(options),
      ...unrefValue(newOptions),
    })
  }
}
