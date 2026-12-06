import type { TryOptions } from '../types'
import { onInit } from '@dcloudio/uni-app'
import { getCurrentInstance } from 'vue'
import { retryBind } from '../utils'

type OnInitParameters = Parameters<typeof onInit>

export type TryOnInitOptions = TryOptions

/**
 * 尝试获取页面生命周期，并调用 onInit
 *
 * 超过重试次数后，按 runFinally 直接执行或抛出异常。
 */
export async function tryOnInit(
  hook: OnInitParameters[0],
  target?: OnInitParameters[1],
  options: TryOnInitOptions = {},
): Promise<void> {
  const { runFinally = true } = options

  const bound = await retryBind(() => {
    const instance = (target || getCurrentInstance()) as OnInitParameters[1] | undefined
    if (!instance) {
      return false
    }
    onInit(hook, instance)
    return true
  }, options)

  if (bound) {
    return
  }

  if (runFinally) {
    return onInit(hook)
  }

  throw new Error('Binding onInit failed, maximum number of attempts exceeded.')
}
