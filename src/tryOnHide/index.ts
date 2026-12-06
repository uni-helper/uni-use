import type { TryOptions } from '../types'
import { onHide } from '@dcloudio/uni-app'
import { getCurrentInstance } from 'vue'
import { retryBind } from '../utils'

type OnHideParameters = Parameters<typeof onHide>

export type TryOnHideOptions = TryOptions

/**
 * 尝试获取页面生命周期，并调用 onHide
 *
 * 超过重试次数后，按 runFinally 直接执行或抛出异常。
 */
export async function tryOnHide(
  hook: OnHideParameters[0],
  target?: OnHideParameters[1],
  options: TryOnHideOptions = {},
): Promise<void> {
  const { runFinally = true } = options

  const bound = await retryBind(() => {
    const instance = (target || getCurrentInstance()) as OnHideParameters[1] | undefined
    if (!instance) {
      return false
    }
    onHide(hook, instance)
    return true
  }, options)

  if (bound) {
    return
  }

  if (runFinally) {
    return onHide(hook)
  }

  throw new Error('Binding onHide failed, maximum number of attempts exceeded.')
}
