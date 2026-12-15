import type { Ref } from 'vue'
import type { ConfigurableEventFilter, ConfigurableFlush, MaybeComputedRef, RemovableRef } from '../types'
import type { StorageEntry } from './entry'
import type { DataType, Serializer } from './serializer'
import { ref, shallowRef, watch } from 'vue'
import { tryOnMounted, unrefValue, watchWithFilter } from '../utils'
import { detachedScope, installStorageInterceptors, store, trackEntryUsage } from './entry'
import { getDefaultSerializer, guessSerializerType } from './serializer'

export type { DataType, Serializer } from './serializer'
export { guessSerializerType }

export type UniStorageLike = Pick<Uni, 'getStorage' | 'setStorage' | 'removeStorage'>

export interface UseStorageOptions<T> extends ConfigurableEventFilter, ConfigurableFlush {
  /**
   * 监听深层变化
   *
   * @default true
   */
  deep?: boolean
  /**
   * 监听 setStorage、removeStorage 和 clearStorage 引起的本地缓存变化
   *
   * @default true
   */
  listenToStorageChanges?: boolean
  /**
   * 本地缓存没有值时，把默认值写入缓存
   *
   * @deprecated ref 和 storage 保持响应式。storage 没有值时，带默认值的 ref 必然写入 storage
   * @default true
   */
  writeDefaults?: boolean
  /**
   * 合并默认值和本地缓存值
   *
   * 值为 true 时浅合并对象。也可以传入函数，自定义合并。
   *
   * @default false
   */
  mergeDefaults?: boolean | ((storageValue: T, defaults: T) => T)
  /** 自定义序列化 */
  serializer?: Serializer<T>
  /**
   * 错误回调
   *
   * 默认用 `console.error` 打印。
   */
  onError?: (error: unknown) => void
  /**
   * 用 shallowRef 存值
   *
   * @default false
   */
  shallow?: boolean
  /**
   * 等组件挂载后再读取本地缓存
   *
   * @default false
   */
  initOnMounted?: boolean
  /** 异步 storage。 */
  storage?: UniStorageLike
}

export function useStorage<T = unknown>(
  key: string,
  initialValue?: MaybeComputedRef<null>,
  options?: UseStorageOptions<T>,
): RemovableRef<T>

export function useStorage<T>(
  key: string,
  initialValue: MaybeComputedRef<T>,
  options?: UseStorageOptions<T>,
): RemovableRef<T>

/**
 * 响应式的本地缓存（异步）
 *
 * https://uniapp.dcloud.net.cn/api/storage/storage.html
 */
export function useStorage<T extends DataType>(
  key: string,
  initialValue?: MaybeComputedRef<T>,
  options: UseStorageOptions<T> = {},
): RemovableRef<T> {
  const {
    flush = 'pre',
    deep = true,
    listenToStorageChanges = true,
    mergeDefaults = false,
    shallow = false,
    eventFilter,
    onError = error => console.error(error),
    initOnMounted,
    storage = uni as UniStorageLike,
  } = options

  const existing = store.get(key) as StorageEntry<T> | undefined
  if (existing) {
    if (listenToStorageChanges) {
      existing.listen = true
      installStorageInterceptors()
    }
    trackEntryUsage(existing)
    return existing
  }

  const rawInit = unrefValue(initialValue) as T
  const type = guessSerializerType<T>(rawInit)
  const data = (shallow ? shallowRef : ref)(rawInit) as Ref<T> as StorageEntry<T>
  const serializer = options.serializer ?? getDefaultSerializer<T>(type)

  data.type = type
  data.serializer = serializer
  data.isUpdating = false
  data.default = rawInit
  data.listen = listenToStorageChanges
  data.syncedSnapshot = undefined
  data.hasSyncedValue = false
  data.version = 0
  data.users = 0
  data.persistent = false
  data.updateByRaw = updateByRaw
  data.clear = clear

  store.set(key, data as unknown as StorageEntry<unknown>)

  const stopWatch = detachedScope.run(() => watchWithFilter(data, () => {
    if (data.isUpdating) {
      return
    }
    // 刚同步进来的值不写回去。深层修改会改变快照，所以仍会写入。
    if (data.hasSyncedValue) {
      let same = false
      if (data.value == null) {
        same = data.syncedSnapshot === undefined
      }
      else {
        try {
          same = data.serializer.write(data.value) === data.syncedSnapshot
        }
        catch {
          same = false
        }
      }
      data.hasSyncedValue = false
      if (same) {
        return
      }
    }
    writeStorage(data.value)
  }, { flush, deep, eventFilter }))

  // 同步监听用户赋值。初始化读取较晚返回时，用它判断结果是否过期。
  const stopVersionWatch = detachedScope.run(() => watch(data, () => {
    if (!data.isUpdating) {
      data.version += 1
    }
  }, { flush: 'sync', deep }))

  data.dispose = () => {
    stopVersionWatch?.()
    stopWatch?.()
    if (data.timer) {
      writeStorageImmediately(data.value)
    }
    store.delete(key)
  }

  if (initOnMounted) {
    tryOnMounted(readStorage)
  }
  else {
    readStorage()
  }

  if (listenToStorageChanges) {
    installStorageInterceptors()
  }

  trackEntryUsage(data)

  return data

  function clearTimer(): void {
    if (data.timer) {
      clearTimeout(data.timer)
      data.timer = undefined
    }
  }

  function writeStorage(val: T): void {
    clearTimer()
    // 同步写入时直接写 storage
    if (flush === 'sync') {
      writeStorageImmediately(val)
      return
    }

    data.timer = setTimeout(writeStorageImmediately, 100, val)
  }

  function writeStorageImmediately(val: T): void {
    clearTimer()

    if (data.isUpdating) {
      return
    }

    try {
      data.isUpdating = true

      if (val == null) {
        storage.removeStorage({
          key,
          fail: error => onError(error),
        })
        clearTimer()
        return
      }
      const serialized = data.serializer.write(val)
      storage.setStorage({
        key,
        data: serialized,
        fail: error => onError(error),
      })
    }
    catch (error) {
      onError(error)
    }
    finally {
      data.isUpdating = false
    }
  }

  function setSyncedValue(value: T): void {
    const snapshot = value == null
      ? undefined
      : data.serializer.write(value)
    const previousUpdating = data.isUpdating
    data.isUpdating = true
    try {
      data.value = value
      data.syncedSnapshot = snapshot
      data.hasSyncedValue = true
      data.version += 1
    }
    finally {
      data.isUpdating = previousUpdating
    }
  }

  function clear(): void {
    setSyncedValue(undefined as unknown as T)
  }

  function updateByRaw(raw: string | null | undefined): void {
    const previousUpdating = data.isUpdating
    data.isUpdating = true
    try {
      if (raw == null) {
        // 没有值时使用默认值
        data.hasSyncedValue = false
        data.value = data.default
        data.version += 1
        return
      }

      // 解析值
      const value: T = data.serializer.read(raw)

      let next: T = value

      if (mergeDefaults) {
        // 传入函数时直接调用
        if (typeof mergeDefaults === 'function') {
          next = mergeDefaults(value, data.default)
        }
        // 对象时浅合并
        else if (type === 'object' && !Array.isArray(value)) {
          const defaults = data.default as Record<string, unknown>
          const current = value as Record<string, unknown>
          next = {
            ...defaults,
            ...current,
          } as T
        }
      }

      setSyncedValue(next)
    }
    catch (err) {
      onError(err)
    }
    finally {
      data.isUpdating = previousUpdating
    }
  }

  function readStorage(): T {
    const readVersion = data.version
    // 读取本地缓存值。
    storage.getStorage({
      key,
      success: ({ data: raw }) => {
        if (data.version === readVersion) {
          updateByRaw(raw)
        }
      },
      fail: () => {
        if (data.version === readVersion) {
          updateByRaw(undefined)
        }
      },
    })

    return data.value
  }
}
