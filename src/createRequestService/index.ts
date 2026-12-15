import type { RequestPromise, UseRequestService } from '../useRequest/types'
import { RequestCanceledError } from '../useRequest/types'

/**
 * 把 uni.request 配置转换成可以中止的 useRequest service。
 *
 * https://uniapp.dcloud.net.cn/api/request/request.html
 */
export function createRequestService<TData = unknown, TParams extends unknown[] = []>(
  config: UniApp.RequestOptions | ((...params: TParams) => UniApp.RequestOptions),
): UseRequestService<TData, TParams> {
  return (...params) => {
    let task: UniApp.RequestTask | undefined
    let rejectRequest: (error: unknown) => void
    const promise = new Promise<TData>((resolve, reject) => {
      rejectRequest = reject
      const options = typeof config === 'function'
        ? config(...params)
        : config
      task = uni.request({
        ...options,
        success: (response) => {
          try {
            options.success?.(response)
            resolve(response.data as TData)
          }
          catch (error) {
            reject(error)
          }
        },
        fail: (error) => {
          try {
            options.fail?.(error)
            reject(error)
          }
          catch (callbackError) {
            reject(callbackError)
          }
        },
      })
    }) as RequestPromise<TData>
    promise.task = task
    promise.abort = () => {
      rejectRequest(new RequestCanceledError())
      task?.abort()
    }
    return promise
  }
}
