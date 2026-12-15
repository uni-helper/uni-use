import type { Ref } from 'vue'
import type { EasyUseRequestReturn, OverallUseRequestReturn, StrictUseRequestReturn, UseRequestOptions } from './legacy'
import type { UseRequestResult, UseRequestService, UseRequestServiceOptions } from './types'
import { useUniRequest } from './legacy'
import { useServiceRequest } from './service'

export { clearCache } from './cache'
export type * from './legacy'
export { RequestCanceledError } from './types'
export type * from './types'

export function useRequest<TRaw, TParams extends unknown[] = any[], TData = TRaw>(
  service: UseRequestService<TRaw, TParams>,
  options: UseRequestServiceOptions<TData, TParams, TRaw> & { formatResult: (result: TRaw) => TData },
): UseRequestResult<TData, TParams>
export function useRequest<TData, TParams extends unknown[] = any[]>(
  service: UseRequestService<TData, TParams>,
  options?: UseRequestServiceOptions<TData, TParams>,
): UseRequestResult<TData, TParams>
export function useRequest<T = any>(
  url: string | Ref<string>,
  config?: Partial<UniApp.RequestOptions>,
  options?: UseRequestOptions<T>,
): StrictUseRequestReturn<T> & Promise<StrictUseRequestReturn<T>>
export function useRequest<T = any>(
  config?: UniApp.RequestOptions,
  options?: UseRequestOptions<T>,
): EasyUseRequestReturn<T> & Promise<EasyUseRequestReturn<T>>
/**
 * 管理异步请求，保留 uni.request 的 URL 调用方式。
 *
 * https://inhiblabcore.github.io/vue-hooks-plus/zh/hooks/useRequest/quick-start
 */
export function useRequest(...args: any[]): UseRequestResult<any, any[]> | (OverallUseRequestReturn<any> & Promise<OverallUseRequestReturn<any>>) {
  if (typeof args[0] === 'function') {
    return useServiceRequest(args[0], args[1])
  }
  return useUniRequest(...args)
}
