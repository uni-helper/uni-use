import type { TryOptions } from '../types'
import { onReady } from '@dcloudio/uni-app'
import { getCurrentInstance } from 'vue'
import { retryBind } from '../utils'

type OnReadyParameters = Parameters<typeof onReady>

export type TryOnReadyOptions = TryOptions

/**
 * 尝试获取页面生命周期，并调用 onReady
 *
 * 超过重试次数后，按 runFinally 直接执行或抛出异常。
 */
export async function tryOnReady(
  hook: OnReadyParameters[0],
  target?: OnReadyParameters[1],
  options: TryOnReadyOptions = {},
): Promise<void> {
  const { runFinally = true } = options

  const bound = await retryBind(() => {
    const instance = (target || getCurrentInstance()) as OnReadyParameters[1] | undefined
    if (!instance) {
      return false
    }
    onReady(hook, instance)
    return true
  }, options)

  if (bound) {
    return
  }

  if (runFinally) {
    return onReady(hook)
  }

  throw new Error('Binding onReady failed, maximum number of attempts exceeded.')
}
