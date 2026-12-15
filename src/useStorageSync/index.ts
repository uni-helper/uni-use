import type { ConfigurableFlushSync, MaybeComputedRef, RemovableRef } from '../types'
import type { UniStorageLike, UseStorageOptions } from '../useStorage'
import { useStorage } from '../useStorage'

export type UniStorageSyncLike = Pick<Uni, 'getStorageSync' | 'setStorageSync' | 'removeStorageSync'> & {
  /** 用于区分缺失 key 和空字符串值。 */
  getStorageInfoSync?: Uni['getStorageInfoSync']
}

function hasStorageKey(storageSync: UniStorageSyncLike, key: string): boolean {
  if (typeof storageSync.getStorageInfoSync !== 'function') {
    return false
  }
  try {
    return storageSync.getStorageInfoSync().keys.includes(key)
  }
  catch {
    return false
  }
}

function parseUniStorageLike(storageSync: UniStorageSyncLike): UniStorageLike {
  const storage: UniStorageLike = {
    getStorage: ({ key, success, fail, complete }: UniNamespace.GetStorageOptions) => {
      try {
        const data = storageSync.getStorageSync(key)
        if (data === '' && !hasStorageKey(storageSync, key)) {
          fail && fail({ errMsg: 'getStorage:fail data not found' })
        }
        else {
          success && success({ data })
        }
      }
      catch (error) {
        fail && fail(error)
      }
      finally {
        complete && complete(void 0)
      }
    },
    setStorage: ({ key, data, success, fail, complete }: UniNamespace.SetStorageOptions) => {
      try {
        const raw = storageSync.setStorageSync(key, data)
        success && success({ data: raw })
      }
      catch (error) {
        fail && fail(error)
      }
      finally {
        complete && complete(void 0)
      }
    },
    removeStorage: ({ key, success, fail, complete }: UniNamespace.RemoveStorageOptions) => {
      try {
        storageSync.removeStorageSync(key)
        success && success({ data: void 0 })
      }
      catch (error) {
        fail && fail(error)
      }
      finally {
        complete && complete(void 0)
      }
    },
  }

  return storage
}

export interface UseStorageSyncOptions<T>
  extends Omit<UseStorageOptions<T>, 'flush' | 'storage'>,
  ConfigurableFlushSync {
  /** 同步 storage 实现 */
  storage?: UniStorageSyncLike
}

export function useStorageSync(
  key: string,
  initialValue: MaybeComputedRef<string>,
  options?: UseStorageSyncOptions<string>,
): RemovableRef<string>
export function useStorageSync(
  key: string,
  initialValue: MaybeComputedRef<boolean>,
  options?: UseStorageSyncOptions<boolean>,
): RemovableRef<boolean>
export function useStorageSync(
  key: string,
  initialValue: MaybeComputedRef<number>,
  options?: UseStorageSyncOptions<number>,
): RemovableRef<number>
export function useStorageSync<T>(
  key: string,
  initialValue: MaybeComputedRef<T>,
  options?: UseStorageSyncOptions<T>,
): RemovableRef<T>
export function useStorageSync<T = unknown>(
  key: string,
  initialValue: MaybeComputedRef<null>,
  options?: UseStorageSyncOptions<T>,
): RemovableRef<T>

/**
 * 响应式的本地缓存（同步）
 *
 * https://uniapp.dcloud.net.cn/api/storage/storage.html
 */
export function useStorageSync<T extends string | number | boolean | object | null>(
  key: string,
  initialValue: MaybeComputedRef<T>,
  options: UseStorageSyncOptions<T> = {},
): RemovableRef<T> {
  const { flush = 'sync', storage, ...others } = options

  // 每次调用都读取当前的 uni 方法。这样后安装的 useInterceptor 仍然生效。
  const storageSync: UniStorageSyncLike = storage ?? {
    getStorageSync: key => uni.getStorageSync(key),
    setStorageSync: (key, data) => uni.setStorageSync(key, data),
    removeStorageSync: key => uni.removeStorageSync(key),
    getStorageInfoSync: () => uni.getStorageInfoSync(),
  }

  const storageAsync = parseUniStorageLike(storageSync)

  return useStorage(key, initialValue, { flush, storage: storageAsync, ...others })
}
