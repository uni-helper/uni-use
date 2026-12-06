import type { Ref, ShallowRef } from 'vue'
import type { Fn } from './types'
import { ref, shallowRef } from 'vue'
import { noop, once, waitFor } from './utils'

/** uni-app 任务 API 的公共回调。请求、下载和上传都带这三个回调。 */
export interface UniTaskConfig {
  success?: Fn
  fail?: Fn
  complete?: Fn
}

/** 可中止的任务。对应 uni.request、uni.downloadFile 和 uni.uploadFile 的返回值。 */
export interface UniTaskLike {
  abort?: (message?: string) => void
}

/** 交给 runner 的回调。createUniTask 负责维护状态。 */
export interface UniTaskHooks<TRaw> {
  success: (raw: TRaw) => void
  fail: (error: UniApp.GeneralCallbackResult) => void
  /** uni 把 success 的结果原样传给 complete。失败时传入错误对象。 */
  complete: (result?: TRaw | UniApp.GeneralCallbackResult) => void
}

/**
 * 可以 `await` 的对象
 *
 * 每次 `await` 都新建一个 Promise。所以重复调用 `execute()` 不会拿到上一次的结果。
 */
export interface UniTaskPromise<R> {
  then: Promise<R>['then']
  catch: Promise<R>['catch']
  finally: Promise<R>['finally']
  readonly [Symbol.toStringTag]: string
}

export interface CreateUniTaskOptions<TRaw, T> {
  /** 用 shallowRef 存 data。默认 true。 */
  shallow?: boolean
  /** 初始数据。 */
  initialData?: T
  /** 每次执行前把 data 重置为 initialData。默认 false。 */
  resetOnExecute?: boolean
  /** 从原始响应取出 data。 */
  toData: (raw: TRaw) => T
  onSuccess?: (data: T) => void
  onError?: (error: UniApp.GeneralCallbackResult) => void
  onFinish?: (result?: UniApp.GeneralCallbackResult) => void
}

/** createUniTask 的返回值。 */
export interface UniTask<TRaw, T> {
  data: Ref<T | undefined>
  response: ShallowRef<TRaw | undefined>
  error: ShallowRef<UniApp.GeneralCallbackResult | undefined>
  isFinished: Ref<boolean>
  isLoading: Ref<boolean>
  isAborted: Ref<boolean>
  /**
   * 中止当前任务
   *
   * 中止后 await 立即结束，不抛错误。
   */
  abort: (message?: string) => void
  /** 记录前置错误，并把状态设为已完成。常用于缺少 URL。 */
  fail: (err: UniApp.GeneralCallbackResult) => void
  /** 生成返回给调用方的 thenable。await 的值是传入的 result。 */
  createPromise: <R>(result: R) => UniTaskPromise<R>
  /** 执行一次任务，返回底层 task。 */
  start: <TConfig extends UniTaskConfig, TTask extends UniTaskLike>(
    config: TConfig,
    runner: (config: TConfig, hooks: UniTaskHooks<TRaw>) => TTask,
  ) => TTask
}

/**
 * 请求、下载和上传共用的状态机
 *
 * 三者只在调用的 uni API 和取数方式上不同。其余逻辑集中在这里，避免分开维护。
 */
export function createUniTask<TRaw, T>(options: CreateUniTaskOptions<TRaw, T>): UniTask<TRaw, T> {
  const {
    shallow = true,
    initialData,
    resetOnExecute = false,
    toData,
    onSuccess = noop,
    onError = noop,
    onFinish = noop,
  } = options

  const response = shallowRef<TRaw>()
  const data = (shallow ? shallowRef : ref)(initialData) as Ref<T | undefined>
  const isFinished = ref(false)
  const isLoading = ref(false)
  const isAborted = ref(false)
  const error = shallowRef<UniApp.GeneralCallbackResult>()

  let currentTask: UniTaskLike | undefined
  let executeCounter = 0

  function abort(message?: string): void {
    if (isFinished.value || !isLoading.value) {
      return
    }
    currentTask?.abort?.(message)
    isAborted.value = true
    isLoading.value = false
    isFinished.value = true
  }

  function loading(value: boolean): void {
    isLoading.value = value
    isFinished.value = !value
  }

  function waitUntilFinished(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      waitFor(isFinished, true)
        .then(() => (error.value
          ? reject(error.value)
          : resolve()))
    })
  }

  /** 记录前置错误，并把状态设为已完成。 */
  function fail(err: UniApp.GeneralCallbackResult): void {
    error.value = err
    isFinished.value = true
  }

  /** 生成对外返回的 thenable。await 的值是传入的 result。 */
  function createPromise<R>(result: R): UniTaskPromise<R> {
    return {
      then: (...args) => waitUntilFinished().then(() => result).then(...args),
      catch: (...args) => waitUntilFinished().then(() => result).catch(...args),
      finally: (...args) => waitUntilFinished().then(() => result).finally(...args),
      // 让 Object.prototype.toString.call(promise) 显示 [object Promise]
      [Symbol.toStringTag]: 'Promise',
    }
  }

  function start<TConfig extends UniTaskConfig, TTask extends UniTaskLike>(
    config: TConfig,
    runner: (config: TConfig, hooks: UniTaskHooks<TRaw>) => TTask,
  ): TTask {
    error.value = undefined
    if (resetOnExecute) {
      data.value = initialData
    }
    abort()
    loading(true)

    executeCounter += 1
    const currentExecuteCounter = executeCounter
    isAborted.value = false

    // uni 有时不触发 complete。success 和 fail 各兜一次。
    const complete = once((result?: TRaw | UniApp.GeneralCallbackResult) => {
      // 旧任务的 complete 可能晚到。它不能改新任务的状态。
      if (currentExecuteCounter !== executeCounter) {
        return
      }
      config.complete?.(result)
      // SAFETY: uni 的 success 结果都带 errMsg。可以直接当作 GeneralCallbackResult。
      onFinish(result as UniApp.GeneralCallbackResult | undefined)
      loading(false)
    })

    const task = runner(config, {
      success: (raw) => {
        // 旧任务的响应和已中止的任务都不写入状态。
        if (currentExecuteCounter !== executeCounter || isAborted.value) {
          return
        }
        config.success?.(raw)
        response.value = raw
        const result = toData(raw)
        data.value = result
        onSuccess(result)
        complete(raw)
      },
      fail: (err) => {
        // 中止后的 fail 是平台上报的取消结果。不把它当作错误。
        if (currentExecuteCounter !== executeCounter || isAborted.value) {
          return
        }
        config.fail?.(err)
        error.value = err
        onError(err)
        complete(err)
      },
      complete,
    })
    currentTask = task

    return task
  }

  return {
    data,
    response,
    error,
    isFinished,
    isLoading,
    isAborted,
    abort,
    fail,
    createPromise,
    start,
  }
}
