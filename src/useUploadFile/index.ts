import type { Ref, ShallowRef } from 'vue'
import type { UniTaskOptionsBase, UniTaskOptionsWithInitialData } from '../uni-task'
import { shallowRef } from 'vue'
import { createInvalidUrlResult, createUniTask, normalizeUniTaskOptions } from '../uni-task'
import { isString } from '../utils'

/**
 * 上传文件
 *
 * https://uniapp.dcloud.net.cn/api/request/network-file.html#uploadfile
 * 接口对标 @vueuse/integrations useAxios 14.3.0
 */

export interface UseUploadFileReturn<T, O extends UseUploadFileOptions = UseUploadFileOptions<T>> {
  task: ShallowRef<UniApp.UploadTask | undefined>

  /** uni.uploadFile 响应 */
  response: ShallowRef<UniApp.UploadFileSuccessCallbackResult | undefined>

  /** uni.uploadFile 响应中的数据 */
  data: O extends UseUploadFileOptionsWithInitialData<T> ? Ref<T> : Ref<T | undefined>

  /** 上传是否完成 */
  isFinished: Ref<boolean>

  /** 上传是否执行中 */
  isLoading: Ref<boolean>

  /** 上传是否已中止 */
  isAborted: Ref<boolean>

  /** 上传中发生的错误 */
  error: ShallowRef<UniApp.GeneralCallbackResult | undefined>

  /** 中止当前上传 */
  abort: (message?: string | undefined) => void

  /** abort 的别名 */
  cancel: (message?: string | undefined) => void

  /** isAborted 的别名 */
  isCanceled: Ref<boolean>
}
export interface StrictUseUploadFileReturn<T, O extends UseUploadFileOptions = UseUploadFileOptions<T>> extends UseUploadFileReturn<T, O> {
  /** 手动开始上传 */
  execute: (
    url?: string | Partial<UniApp.UploadFileOption>,
    config?: Partial<UniApp.UploadFileOption>,
  ) => PromiseLike<StrictUseUploadFileReturn<T, O>>
}
export interface EasyUseUploadFileReturn<T, O extends UseUploadFileOptions = UseUploadFileOptions<T>> extends UseUploadFileReturn<T, O> {
  /** 手动开始上传 */
  execute: (
    url: string,
    config?: Partial<UniApp.UploadFileOption>,
  ) => PromiseLike<EasyUseUploadFileReturn<T, O>>
}
export type OverallUseUploadFileReturn<T, O extends UseUploadFileOptions = UseUploadFileOptions<T>>
  = | StrictUseUploadFileReturn<T, O>
    | EasyUseUploadFileReturn<T, O>

export interface UseUploadFileOptionsBase<T = any> extends UniTaskOptionsBase<T> {}
export interface UseUploadFileOptionsWithInitialData<T> extends UniTaskOptionsWithInitialData<T> {}
export type UseUploadFileOptions<T = any>
  = | UseUploadFileOptionsBase<T>
    | UseUploadFileOptionsWithInitialData<T>

export function useUploadFile<T = any, O extends UseUploadFileOptionsWithInitialData<T> = UseUploadFileOptionsWithInitialData<T>>(
  url: string,
  config: Partial<UniApp.UploadFileOption> | undefined,
  options: O,
): StrictUseUploadFileReturn<T, O> & PromiseLike<StrictUseUploadFileReturn<T, O>>
export function useUploadFile<T = any, O extends UseUploadFileOptionsBase<T> = UseUploadFileOptionsBase<T>>(
  url: string,
  config?: Partial<UniApp.UploadFileOption>,
  options?: O,
): StrictUseUploadFileReturn<T, O> & PromiseLike<StrictUseUploadFileReturn<T, O>>
export function useUploadFile<T = any, O extends UseUploadFileOptionsWithInitialData<T> = UseUploadFileOptionsWithInitialData<T>>(
  config: Partial<UniApp.UploadFileOption> | undefined,
  options: O,
): EasyUseUploadFileReturn<T, O> & PromiseLike<EasyUseUploadFileReturn<T, O>>
export function useUploadFile<T = any, O extends UseUploadFileOptionsBase<T> = UseUploadFileOptionsBase<T>>(
  config?: Partial<UniApp.UploadFileOption>,
  options?: O,
): EasyUseUploadFileReturn<T, O> & PromiseLike<EasyUseUploadFileReturn<T, O>>

/** uni.uploadFile 的封装 */
export function useUploadFile<T = any, O extends UseUploadFileOptions<T> = UseUploadFileOptions<T>>(
  ...args: unknown[]
): OverallUseUploadFileReturn<T, O> & PromiseLike<OverallUseUploadFileReturn<T, O>> {
  const url: string | undefined = isString(args[0])
    ? args[0]
    : undefined
  const argsPlaceholder = isString(url)
    ? 1
    : 0

  const defaultConfig: Partial<UniApp.UploadFileOption> = (args[0 + argsPlaceholder] as Partial<UniApp.UploadFileOption> | undefined) ?? {}
  const optionsArg = args[1 + argsPlaceholder] as UseUploadFileOptions<T> | undefined
  const { options, initialData } = normalizeUniTaskOptions<T>(optionsArg, {
    immediate: !!argsPlaceholder,
    shallow: true,
    abortPrevious: true,
  })
  const resolvedUrl = url ?? defaultConfig.url

  const { immediate } = options

  const task = shallowRef<UniApp.UploadTask>()

  const uniTask = createUniTask<UniApp.UploadFileSuccessCallbackResult, T>({
    ...options,
    initialData,
    toData: raw => raw.data as unknown as T,
  })

  const { data, response, error, isFinished, isLoading, isAborted, abort } = uniTask

  // result 建好后再赋值。execute 返回它，保证拿到同一个 thenable。
  let promise: Promise<OverallUseUploadFileReturn<T, O>>

  const execute: OverallUseUploadFileReturn<T, O>['execute'] = (
    executeUrl: string | Partial<UniApp.UploadFileOption> | undefined = url,
    config: Partial<UniApp.UploadFileOption> = {},
  ) => {
    const _url = typeof executeUrl === 'string'
      ? executeUrl
      : resolvedUrl ?? config.url

    if (_url === undefined || _url === '') {
      uniTask.fail(createInvalidUrlResult('uploadFile'))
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
      uni.uploadFile({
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
  } as OverallUseUploadFileReturn<T, O>

  promise = uniTask.createPromise(result)

  if (immediate && resolvedUrl) {
    (execute as StrictUseUploadFileReturn<T, O>['execute'])()
  }

  return {
    ...result,
    ...promise,
  } as OverallUseUploadFileReturn<T, O> & Promise<OverallUseUploadFileReturn<T, O>>
}
