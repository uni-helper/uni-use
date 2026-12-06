import { onBackPress } from '@dcloudio/uni-app'
import { getCurrentInstance } from 'vue'
import { retryBind } from '../utils'

export interface TryOnBackPressOptions {
  /**
   * 最大尝试次数
   *
   * @default 3
   */
  retry?: number
  /**
   * 尝试间隔时长，单位 ms
   *
   * @default 500
   */
  interval?: number
}

type OnBackPressParameters = Parameters<typeof onBackPress>

/** 尝试绑定 onBackPress，超出尝试次数将抛出异常 */
export async function tryOnBackPress(
  hook: OnBackPressParameters[0],
  target?: OnBackPressParameters[1],
  options: TryOnBackPressOptions = {},
): Promise<void> {
  const bound = await retryBind(() => {
    const instance = (target || getCurrentInstance()) as OnBackPressParameters[1] | undefined
    if (!instance) {
      return false
    }
    onBackPress(hook, instance)
    return true
  }, options)

  if (!bound) {
    throw new Error('Binding onBackPress failed, maximum number of attempts exceeded.')
  }
}
