import type { TryOptions } from '../types'
import { onShow } from '@dcloudio/uni-app'
import { getCurrentInstance } from 'vue'
import { retryBind } from '../utils'

type OnShowParameters = Parameters<typeof onShow>

export type TryOnShowOptions = TryOptions

/**
 * 尝试获取页面生命周期，并调用 onShow
 *
 * 超过重试次数后，按 runFinally 直接执行或抛出异常。
 */
export async function tryOnShow(
  hook: OnShowParameters[0],
  target?: OnShowParameters[1],
  options: TryOnShowOptions = {},
): Promise<void> {
  const { runFinally = true } = options

  const bound = await retryBind(() => {
    const instance = (target || getCurrentInstance()) as OnShowParameters[1] | undefined
    if (!instance) {
      return false
    }
    onShow(hook, instance)
    return true
  }, options)

  if (bound) {
    return
  }

  if (runFinally) {
    return onShow(hook)
  }

  throw new Error('Binding onShow failed, maximum number of attempts exceeded.')
}
