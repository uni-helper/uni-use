import type { ConfigurableEventFilter, ConfigurableFlush, MaybeComputedRef, RemovableRef } from '../types'
import { ref, shallowRef } from 'vue'
import { isFunction, unrefValue, watchWithFilter } from '../utils'

export interface UseGlobalDataOptions<T extends object | undefined>
  extends ConfigurableEventFilter,
  ConfigurableFlush {
  /**
   * globalData 没有值时写入默认值
   *
   * @default true
   */
  writeDefaults?: boolean
  /**
   * 合并默认值和已有值
   *
   * 值为 true 时浅合并对象。也可以传入函数，自定义合并。
   *
   * @default false
   */
  mergeDefaults?: boolean | ((nextValue: T, prevValue: T) => T)
  /**
   * 用 shallowRef 存值
   *
   * @default false
   */
  shallow?: boolean
  /**
   * 监听深层变化
   *
   * @default true
   */
  deep?: boolean
}

/**
 * globalData
 *
 * https://uniapp.dcloud.net.cn/collocation/App.html#globaldata
 */

export function useGlobalData<T extends object | undefined>(
  initialValue: MaybeComputedRef<T>,
  options: UseGlobalDataOptions<T> = {},
): RemovableRef<T> {
  const {
    writeDefaults = true,
    mergeDefaults = false,
    shallow = false,
    deep = true,
    flush = 'pre',
    eventFilter,
  } = options

  const app = getApp()

  const rawInit: T = unrefValue(initialValue)

  const data = (shallow ? shallowRef : ref)(initialValue) as RemovableRef<T>

  watchWithFilter(data, () => (app.globalData = data.value ?? undefined), {
    flush,
    deep,
    eventFilter,
  })

  function read(): any {
    // 读取已有值。
    const rawValue = app.globalData
    if (rawValue == null) {
      if (writeDefaults && rawInit !== null) {
        app.globalData = rawInit
      }
      return rawInit
    }
    else if (mergeDefaults) {
      const value = rawValue as T
      return isFunction(mergeDefaults)
        ? mergeDefaults(value, rawInit)
        : {
            ...(rawInit as any),
            ...value,
          }
    }
    else {
      return rawValue
    }
  }

  data.value = read()

  return data
}
