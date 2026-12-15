import type { Ref, ShallowRef, WatchSource } from 'vue'
import type { MaybeRefOrGetter } from '../types'

/** 可以中止的 service Promise。普通 Promise 也可以作为 service 返回值。 */
export interface RequestPromise<T> extends Promise<T> {
  abort?: () => void
  task?: UniApp.RequestTask
}

export type UseRequestService<TData, TParams extends unknown[]> = (...params: TParams) => RequestPromise<TData>

export interface RequestCacheData<TData = unknown, TParams extends unknown[] = unknown[]> {
  data: TData
  params: TParams
  time: number
}

/** service 调用方式的配置。URL 调用方式继续使用 UseRequestOptions。 */
export interface UseRequestServiceOptions<TData, TParams extends unknown[] = any[], TRaw = TData> {
  manual?: boolean
  defaultParams?: TParams
  initialData?: TData | Ref<TData>
  shallow?: boolean
  ready?: MaybeRefOrGetter<boolean>
  refreshDeps?: (WatchSource | object)[] | boolean
  refreshDepsAction?: () => void
  loadingDelay?: MaybeRefOrGetter<number>
  formatResult?: (result: TRaw) => TData
  onBefore?: (params: TParams) => void
  onSuccess?: (data: TData, params: TParams) => void
  onError?: (error: unknown, params: TParams) => void
  onFinally?: (params: TParams, data?: TData, error?: unknown) => void
  pollingInterval?: MaybeRefOrGetter<number>
  pollingWhenHidden?: boolean
  pollingErrorRetryCount?: number
  refreshOnWindowFocus?: MaybeRefOrGetter<boolean>
  focusTimespan?: MaybeRefOrGetter<number>
  debounceWait?: MaybeRefOrGetter<number>
  debounceLeading?: MaybeRefOrGetter<boolean>
  debounceTrailing?: MaybeRefOrGetter<boolean>
  debounceMaxWait?: MaybeRefOrGetter<number>
  throttleWait?: MaybeRefOrGetter<number>
  throttleLeading?: MaybeRefOrGetter<boolean>
  throttleTrailing?: MaybeRefOrGetter<boolean>
  retryCount?: number
  retryInterval?: number
  cacheKey?: string | ((params?: TParams) => string | undefined | null)
  cacheTime?: number
  staleTime?: number
}

export interface UseRequestResult<TData, TParams extends unknown[]> {
  data: Ref<TData | undefined>
  loading: Ref<boolean>
  error: ShallowRef<unknown>
  params: ShallowRef<TParams | []>
  /** 只有 service 返回底层 task 时才有值。 */
  task: ShallowRef<UniApp.RequestTask | undefined>
  run: (...params: TParams) => void
  runAsync: (...params: TParams) => Promise<TData>
  refresh: () => void
  refreshAsync: () => Promise<TData>
  cancel: () => void
  mutate: (data?: TData | ((oldData: TData | undefined) => TData | undefined)) => void
}

/** 取消、被新请求替代或 ready 为 false 时拒绝 runAsync，避免等待挂起。 */
export class RequestCanceledError extends Error {
  constructor(message = '请求已取消') {
    super(message)
    this.name = 'RequestCanceledError'
  }
}
