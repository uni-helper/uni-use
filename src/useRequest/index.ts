import type { Ref, ShallowRef } from 'vue'
import type { UniTaskOptionsBase, UniTaskOptionsWithInitialData } from '../uni-task'
import { isRef, ref, shallowRef } from 'vue'
import { createInvalidUrlResult, createUniTask, normalizeUniTaskOptions } from '../uni-task'
import { isString } from '../utils'

/**
 * 请求
 *
 * https://uniapp.dcloud.net.cn/api/request/request.html
 * 接口对标 @vueuse/integrations useAxios 14.3.0
 */

export interface UseRequestReturn<T, O extends UseRequestOptions = UseRequestOptions<T>> {
  task: ShallowRef<UniApp.RequestTask | undefined>

  /** uni.request 响应 */
  response: ShallowRef<UniApp.RequestSuccessCallbackResult | undefined>

  /** uni.request 响应中的数据 */
  data: O extends UseRequestOptionsWithInitialData<T> ? Ref<T> : Ref<T | undefined>

  /** 请求是否完成 */
  isFinished: Ref<boolean>

  /** 请求是否执行中 */
  isLoading: Ref<boolean>

  /** 请求是否已中止 */
  isAborted: Ref<boolean>

  /** 请求中发生的错误 */
  error: ShallowRef<UniApp.GeneralCallbackResult | undefined>

  /** 中止当前请求 */
  abort: (message?: string | undefined) => void

  /** abort 的别名 */
  cancel: (message?: string | undefined) => void

  /** isAborted 的别名 */
  isCanceled: Ref<boolean>
}
export interface StrictUseRequestReturn<T, O extends UseRequestOptions = UseRequestOptions<T>> extends UseRequestReturn<T, O> {
  /** 手动开始请求 */
  execute: (
    url?: string | UniApp.RequestOptions,
    config?: UniApp.RequestOptions,
  ) => Promise<StrictUseRequestReturn<T, O>>
}
export interface EasyUseRequestReturn<T, O extends UseRequestOptions = UseRequestOptions<T>> extends UseRequestReturn<T, O> {
  /** 手动开始请求 */
  execute: (url: string, config?: UniApp.RequestOptions) => Promise<EasyUseRequestReturn<T, O>>
}
export type OverallUseRequestReturn<T, O extends UseRequestOptions = UseRequestOptions<T>> = StrictUseRequestReturn<T, O> | EasyUseRequestReturn<T, O>

export interface UseRequestOptionsBase<T = any> extends UniTaskOptionsBase<T> {}
export interface UseRequestOptionsWithInitialData<T> extends UniTaskOptionsWithInitialData<T> {}
export type UseRequestOptions<T = any> = UseRequestOptionsBase<T> | UseRequestOptionsWithInitialData<T>

export function useRequest<T = any, O extends UseRequestOptionsWithInitialData<T> = UseRequestOptionsWithInitialData<T>>(
  url: string | Ref<string>,
  config: Partial<UniApp.RequestOptions> | undefined,
  options: O,
): StrictUseRequestReturn<T, O> & Promise<StrictUseRequestReturn<T, O>>
export function useRequest<T = any, O extends UseRequestOptionsBase<T> = UseRequestOptionsBase<T>>(
  url: string | Ref<string>,
  config?: Partial<UniApp.RequestOptions>,
  options?: O,
): StrictUseRequestReturn<T, O> & Promise<StrictUseRequestReturn<T, O>>
export function useRequest<T = any, O extends UseRequestOptionsWithInitialData<T> = UseRequestOptionsWithInitialData<T>>(
  config: UniApp.RequestOptions | undefined,
  options: O,
): EasyUseRequestReturn<T, O> & Promise<EasyUseRequestReturn<T, O>>
export function useRequest<T = any, O extends UseRequestOptionsBase<T> = UseRequestOptionsBase<T>>(
  config?: UniApp.RequestOptions,
  options?: O,
): EasyUseRequestReturn<T, O> & Promise<EasyUseRequestReturn<T, O>>

/** uni.request 的封装 */
export function useRequest<T = any, O extends UseRequestOptions<T> = UseRequestOptions<T>>(
  ...args: any[]
): OverallUseRequestReturn<T, O> & Promise<OverallUseRequestReturn<T, O>> {
  let urlRef = ref<string | undefined>()

  const tmpArgs = [...args] // copy
  if (tmpArgs.length > 0) {
    if (isString(tmpArgs[0])) {
      urlRef.value = tmpArgs.shift() // 取出 tmpArgs[0] 作为 url
    }
    else if (isRef(tmpArgs[0]) && isString(tmpArgs[0].value)) {
      urlRef = shallowRef(tmpArgs.shift())
    }
  }

  const defaultConfig: Partial<UniApp.RequestOptions> = {
    ...(tmpArgs[0] ?? {}),
  }
  const optionsArg = tmpArgs[1] as UseRequestOptions<T> | undefined
  const { options, initialData } = normalizeUniTaskOptions<T>(optionsArg, {
    immediate: !!urlRef.value,
    shallow: true,
    abortPrevious: true,
  })

  if (!urlRef.value) {
    urlRef.value = defaultConfig.url
  }

  const { immediate } = options

  const task = shallowRef<UniApp.RequestTask>()

  const uniTask = createUniTask<UniApp.RequestSuccessCallbackResult, T>({
    ...options,
    initialData,
    toData: raw => raw.data as unknown as T,
  })

  const { data, response, error, isFinished, isLoading, isAborted, abort } = uniTask

  // result 建好后再赋值。execute 返回它，保证拿到同一个 thenable。
  let promise: Promise<OverallUseRequestReturn<T, O>>

  const execute = ((
    executeUrl?: string | UniApp.RequestOptions,
    config: Partial<UniApp.RequestOptions> = {},
  ) => {
    const _url = typeof executeUrl === 'string'
      ? executeUrl
      : urlRef.value ?? config.url

    if (_url === undefined || _url === '') {
      uniTask.fail(createInvalidUrlResult('request'))
      return promise
    }

    const _config = {
      ...defaultConfig,
      ...(typeof executeUrl === 'object'
        ? executeUrl
        : config),
      url: _url,
    }

    task.value = uniTask.start(_config, (merged, hooks) =>
      uni.request({
        ...merged,
        ...hooks,
      }))

    return promise
  }) as OverallUseRequestReturn<T, O>['execute']

  const result = {
    task,
    response,
    data,
    error,
    isFinished,
    isLoading,
    cancel: abort,
    isAborted,
    isCanceled: isAborted,
    abort,
    execute,
  } as OverallUseRequestReturn<T, O>

  promise = uniTask.createPromise(result)

  if (immediate && !!urlRef.value) {
    (execute as StrictUseRequestReturn<T, O>['execute'])()
  }

  return {
    ...result,
    ...promise,
  } as OverallUseRequestReturn<T, O> & Promise<OverallUseRequestReturn<T, O>>
}
