import type { TryOptions } from '../types'
import { onLoad } from '@dcloudio/uni-app'
import { getCurrentInstance } from 'vue'
import { retryBind } from '../utils'

type OnLoadParameters = Parameters<typeof onLoad>

export type TryOnLoadOptions = TryOptions

/**
 * 尝试获取页面生命周期，并调用 onLoad
 *
 * 超过重试次数后，按 runFinally 直接执行或抛出异常。
 */
export async function tryOnLoad(
  hook: OnLoadParameters[0],
  target?: OnLoadParameters[1],
  options: TryOnLoadOptions = {},
): Promise<void> {
  const { runFinally = true } = options

  const bound = await retryBind(() => {
    const instance = (target || getCurrentInstance()) as OnLoadParameters[1] | undefined
    if (!instance) {
      return false
    }
    onLoad(hook, instance)
    return true
  }, options)

  if (bound) {
    return
  }

  if (runFinally) {
    return onLoad(hook)
  }

  throw new Error('Binding onLoad failed, maximum number of attempts exceeded.')
}
