import type { Ref } from 'vue'
import type { Serializer, SerializerType } from './serializer'
import { effectScope } from 'vue'
import { tryOnScopeDispose } from '../tryOnScopeDispose'
import { useInterceptor } from '../useInterceptor'

export interface StorageEntry<T> extends Ref<T> {
  type: SerializerType
  isUpdating: boolean
  serializer: Serializer<T>
  default: T
  /** 写入 storage 的定时器 */
  timer: ReturnType<typeof setTimeout> | undefined
  /** 监听外部引起的 storage 变化 */
  listen: boolean
  /** 刚从 storage 同步进来的值序列化后的快照。watcher 见到它就跳过回写。 */
  syncedSnapshot: string | undefined
  hasSyncedValue: boolean
  /** 数据版本。用户修改或外部同步时递增。用于丢弃过期的初始化读取。 */
  version: number
  /** 当前活跃的作用域数量。 */
  users: number
  /** 有作用域外的调用方时，数据保持到进程结束。 */
  persistent: boolean
  /** 用原始值更新 data。 */
  updateByRaw: (raw: string | null | undefined) => void
  /** 把变量清空，并通知 watcher 不回写 storage。 */
  clear: () => void
  /** 最后一个作用域卸载时释放资源。 */
  dispose: () => void
}

export const store = new Map<string, StorageEntry<unknown>>()

let interceptorsInstalled = false
/** 拦截器必须活到进程结束。把它挂在独立作用域上，该作用域不会被 stop。 */
export const detachedScope = effectScope(true)

export function trackEntryUsage<T>(entry: StorageEntry<T>): void {
  const registered = tryOnScopeDispose(() => {
    entry.users -= 1
    if (entry.users <= 0 && !entry.persistent) {
      entry.dispose()
    }
  })
  if (registered) {
    entry.users += 1
  }
  else {
    entry.persistent = true
  }
}

/**
 * 全局只安装一次 storage 拦截器
 *
 * 拦截器按 key 从 store 里查对应的条目。以前每个 key 装 6 个拦截器，key 多时每次 storage 调用都要遍历全部拦截器。
 */
export function installStorageInterceptors(): void {
  if (interceptorsInstalled) {
    return
  }
  interceptorsInstalled = true

  // 用独立作用域注册。避免跟着第一个调用 useStorage 的组件一起卸载。
  detachedScope.run(() => {
    useInterceptor('setStorage', {
      invoke: (args) => {
        const data = store.get(args[0].key)
        if (!data?.listen || data.isUpdating) {
          return
        }

        const raw = (typeof args[0].data !== 'string' && args[0].data != null)
          ? JSON.stringify(args[0].data)
          : args[0].data

        data.updateByRaw(raw)
      },
    })

    useInterceptor('setStorageSync', {
      invoke: (args) => {
        const data = store.get(args[0])
        if (!data?.listen || data.isUpdating) {
          return
        }

        const raw = (typeof args[1] !== 'string' && args[1] != null)
          ? JSON.stringify(args[1])
          : args[1]

        data.updateByRaw(raw)
      },
    })

    useInterceptor('removeStorage', {
      invoke: (args) => {
        const data = store.get(args[0].key)
        if (!data?.listen || data.isUpdating) {
          return
        }
        data.clear()
      },
    })

    useInterceptor('removeStorageSync', {
      invoke: (args) => {
        const data = store.get(args[0])
        if (!data?.listen || data.isUpdating) {
          return
        }
        data.clear()
      },
    })

    // 清空全部缓存。没有 key 可以筛，逐个通知。
    const clearAll = (): void => {
      for (const data of store.values()) {
        if (!data.listen) {
          continue
        }
        data.clear()
      }
    }

    useInterceptor('clearStorage', { complete: clearAll })
    useInterceptor('clearStorageSync', { complete: clearAll })
  })
}
