import type { Ref, ShallowRef } from 'vue'
import type { UniTaskOptionsBase, UniTaskOptionsWithInitialData } from '../uni-task'
import { shallowRef } from 'vue'
import { createInvalidUrlResult, createUniTask, normalizeUniTaskOptions } from '../uni-task'
import { isString } from '../utils'

/**
 * 下载文件
 *
 * https://uniapp.dcloud.net.cn/api/request/network-file.html#downloadfile
 * 接口对标 @vueuse/integrations useAxios 14.3.0
 */

export interface UseDownloadFileReturn<T, O extends UseDownloadFileOptions = UseDownloadFileOptions<T>> {
  task: ShallowRef<UniApp.DownloadTask | undefined>

  /** uni.downloadFile 响应 */
  response: ShallowRef<UniApp.DownloadSuccessData | undefined>

  /** uni.downloadFile 响应中的数据 */
  data: O extends UseDownloadFileOptionsWithInitialData<T> ? Ref<T> : Ref<T | undefined>

  /** 下载是否完成 */
  isFinished: Ref<boolean>

  /** 下载是否执行中 */
  isLoading: Ref<boolean>

  /** 下载是否已中止 */
  isAborted: Ref<boolean>

  /** 下载中发生的错误 */
  error: ShallowRef<UniApp.GeneralCallbackResult | undefined>

  /** 中止当前下载 */
  abort: (message?: string | undefined) => void

  /** abort 的别名 */
  cancel: (message?: string | undefined) => void

  /** isAborted 的别名 */
  isCanceled: Ref<boolean>
}
export interface StrictUseDownloadFileReturn<T, O extends UseDownloadFileOptions = UseDownloadFileOptions<T>> extends UseDownloadFileReturn<T, O> {
  /** 手动开始下载 */
  execute: (
    url?: string | Partial<UniApp.DownloadFileOption>,
    config?: Partial<UniApp.DownloadFileOption>,
  ) => PromiseLike<StrictUseDownloadFileReturn<T, O>>
}
export interface EasyUseDownloadFileReturn<T, O extends UseDownloadFileOptions = UseDownloadFileOptions<T>> extends UseDownloadFileReturn<T, O> {
  /** 手动开始下载 */
  execute: (
    url: string,
    config?: Partial<UniApp.DownloadFileOption>,
  ) => PromiseLike<EasyUseDownloadFileReturn<T, O>>
}
export type OverallUseDownloadFileReturn<T, O extends UseDownloadFileOptions = UseDownloadFileOptions<T>>
  = | StrictUseDownloadFileReturn<T, O>
    | EasyUseDownloadFileReturn<T, O>

export interface UseDownloadFileOptionsBase<T = any> extends UniTaskOptionsBase<T> {}
export interface UseDownloadFileOptionsWithInitialData<T> extends UniTaskOptionsWithInitialData<T> {}
export type UseDownloadFileOptions<T = any>
  = | UseDownloadFileOptionsBase<T>
    | UseDownloadFileOptionsWithInitialData<T>

export function useDownloadFile<T = any, O extends UseDownloadFileOptionsWithInitialData<T> = UseDownloadFileOptionsWithInitialData<T>>(
  url: string,
  config: Partial<UniApp.DownloadFileOption> | undefined,
  options: O,
): StrictUseDownloadFileReturn<T, O> & PromiseLike<StrictUseDownloadFileReturn<T, O>>
export function useDownloadFile<T = any, O extends UseDownloadFileOptionsBase<T> = UseDownloadFileOptionsBase<T>>(
  url: string,
  config?: Partial<UniApp.DownloadFileOption>,
  options?: O,
): StrictUseDownloadFileReturn<T, O> & PromiseLike<StrictUseDownloadFileReturn<T, O>>
export function useDownloadFile<T = any, O extends UseDownloadFileOptionsWithInitialData<T> = UseDownloadFileOptionsWithInitialData<T>>(
  config: Partial<UniApp.DownloadFileOption> | undefined,
  options: O,
): EasyUseDownloadFileReturn<T, O> & PromiseLike<EasyUseDownloadFileReturn<T, O>>
export function useDownloadFile<T = any, O extends UseDownloadFileOptionsBase<T> = UseDownloadFileOptionsBase<T>>(
  config?: Partial<UniApp.DownloadFileOption>,
  options?: O,
): EasyUseDownloadFileReturn<T, O> & PromiseLike<EasyUseDownloadFileReturn<T, O>>

/** uni.downloadFile 的封装 */
export function useDownloadFile<T = any, O extends UseDownloadFileOptions<T> = UseDownloadFileOptions<T>>(
  ...args: unknown[]
): OverallUseDownloadFileReturn<T, O> & PromiseLike<OverallUseDownloadFileReturn<T, O>> {
  const url: string | undefined = isString(args[0])
    ? args[0]
    : undefined
  const argsPlaceholder = isString(url)
    ? 1
    : 0

  const defaultConfig: Partial<UniApp.DownloadFileOption> = (args[0 + argsPlaceholder] as Partial<UniApp.DownloadFileOption> | undefined) ?? {}
  const optionsArg = args[1 + argsPlaceholder] as UseDownloadFileOptions<T> | undefined
  const { options, initialData } = normalizeUniTaskOptions<T>(optionsArg, {
    immediate: !!argsPlaceholder,
    shallow: true,
    abortPrevious: true,
  })
  const resolvedUrl = url ?? defaultConfig.url

  const { immediate } = options

  const task = shallowRef<UniApp.DownloadTask>()

  const uniTask = createUniTask<UniApp.DownloadSuccessData, T>({
    ...options,
    initialData,
    toData: (raw) => {
      // SAFETY: 官方类型没有 data。部分平台把响应体放在这里。
      const withData = raw as unknown as { data?: T }
      return withData?.data ?? { tempFilePath: raw?.tempFilePath } as T
    },
  })

  const { data, response, error, isFinished, isLoading, isAborted, abort } = uniTask

  // result 建好后再赋值。execute 返回它，保证拿到同一个 thenable。
  let promise: Promise<OverallUseDownloadFileReturn<T, O>>

  const execute: OverallUseDownloadFileReturn<T, O>['execute'] = (
    executeUrl: string | Partial<UniApp.DownloadFileOption> | undefined = url,
    config: Partial<UniApp.DownloadFileOption> = {},
  ) => {
    const _url = typeof executeUrl === 'string'
      ? executeUrl
      : resolvedUrl ?? config.url

    if (_url === undefined || _url === '') {
      uniTask.fail(createInvalidUrlResult('downloadFile'))
      return promise
    }

    const _config = {
      ...defaultConfig,
      ...(executeUrl && typeof executeUrl === 'object'
        ? executeUrl
        : config),
      url: _url,
    }

    task.value = uniTask.start(_config, (merged, hooks) =>
      uni.downloadFile({
        ...merged,
        ...hooks,
      }))

    return promise
  }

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
  } as OverallUseDownloadFileReturn<T, O>

  promise = uniTask.createPromise(result)

  if (immediate && resolvedUrl) {
    (execute as StrictUseDownloadFileReturn<T, O>['execute'])()
  }

  return {
    ...result,
    ...promise,
  } as OverallUseDownloadFileReturn<T, O> & Promise<OverallUseDownloadFileReturn<T, O>>
}
