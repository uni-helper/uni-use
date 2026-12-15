import type { RequestCacheData, RequestPromise } from './types'

interface CacheEntry {
  value: RequestCacheData
  expires: number
  timer?: ReturnType<typeof setTimeout>
}

interface SharedRequest {
  promise: RequestPromise<unknown>
  consumers: Set<symbol>
}

const cache = new Map<string, CacheEntry>()
const requests = new Map<string, SharedRequest>()
const listeners = new Map<string, Set<(value: RequestCacheData) => void>>()

export function readRequestCache(key: string): RequestCacheData | undefined {
  const entry = cache.get(key)
  if (entry && (entry.expires === -1 || entry.expires > Date.now())) {
    return entry.value
  }
  clearTimeout(entry?.timer)
  cache.delete(key)
}

export function writeRequestCache(key: string, value: RequestCacheData, cacheTime: number): void {
  clearTimeout(cache.get(key)?.timer)
  if (cacheTime !== 0) {
    const entry: CacheEntry = {
      value,
      expires: cacheTime < 0
        ? -1
        : Date.now() + cacheTime,
    }
    if (cacheTime > 0) {
      entry.timer = setTimeout(() => {
        if (cache.get(key) === entry) {
          cache.delete(key)
        }
      }, cacheTime)
    }
    cache.set(key, entry)
  }
  else {
    cache.delete(key)
  }
  for (const listener of listeners.get(key) ?? []) {
    listener(value)
  }
}

export function subscribeRequestCache(key: string, listener: (value: RequestCacheData) => void): () => void {
  const subscribers = listeners.get(key) ?? new Set()
  subscribers.add(listener)
  listeners.set(key, subscribers)
  return () => {
    subscribers.delete(listener)
    if (!subscribers.size) {
      listeners.delete(key)
    }
  }
}

/** 相同 key 共用请求。最后一个订阅者取消时才中止底层任务。 */
export function shareRequest<T>(key: string | undefined, start: () => RequestPromise<T>): {
  promise: RequestPromise<T>
  release: (abort?: boolean) => void
} {
  let shared = key !== undefined
    ? requests.get(key)
    : undefined
  if (!shared) {
    shared = {
      promise: start(),
      consumers: new Set(),
    }
    if (key !== undefined) {
      requests.set(key, shared)
      const current = shared
      const clean = (): void => {
        if (requests.get(key) === current) {
          requests.delete(key)
        }
      }
      void shared.promise.then(clean, clean)
    }
  }
  const current = shared
  const token = Symbol('request')
  current.consumers.add(token)
  return {
    promise: current.promise as RequestPromise<T>,
    release: (abort = false): void => {
      current.consumers.delete(token)
      if (abort && !current.consumers.size) {
        if (key !== undefined && requests.get(key) === current) {
          requests.delete(key)
        }
        current.promise.abort?.()
      }
    },
  }
}

/**
 * 删除 useRequest 的成功结果缓存。
 *
 * https://inhiblabcore.github.io/vue-hooks-plus/zh/hooks/useRequest/cache
 */
export function clearCache(keys?: string | string[]): void {
  if (keys === undefined) {
    cache.forEach(entry => clearTimeout(entry.timer))
    cache.clear()
    return
  }
  for (const key of typeof keys === 'string'
    ? [keys]
    : keys) {
    clearTimeout(cache.get(key)?.timer)
    cache.delete(key)
  }
}
