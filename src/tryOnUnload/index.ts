import type { TryOptions } from '../types'
import { onUnload } from '@dcloudio/uni-app'
import { getCurrentInstance } from 'vue'
import { retryBind } from '../utils'

type OnUnloadParameters = Parameters<typeof onUnload>

export type TryOnUnloadOptions = TryOptions

/**
 * 尝试获取页面生命周期，并调用 onUnload
 *
 * 超过重试次数后，按 runFinally 直接执行或抛出异常。
 */
export async function tryOnUnload(
  hook: OnUnloadParameters[0],
  target?: OnUnloadParameters[1],
  options: TryOnUnloadOptions = {},
): Promise<void> {
  const { runFinally = true } = options

  const bound = await retryBind(() => {
    const instance = (target || getCurrentInstance()) as OnUnloadParameters[1] | undefined
    if (!instance) {
      return false
    }
    onUnload(hook, instance)
    return true
  }, options)

  if (bound) {
    return
  }

  if (runFinally) {
    return onUnload(hook)
  }

  throw new Error('Binding onUnload failed, maximum number of attempts exceeded.')
}
