import type { Ref, ShallowRef } from 'vue'
import type { UseRequestResult, UseRequestService, UseRequestServiceOptions } from './types'
import { onHide, onShow } from '@dcloudio/uni-app'
import { getCurrentInstance, isRef, ref, shallowRef, watch, watchEffect } from 'vue'
import { tryOnScopeDispose } from '../tryOnScopeDispose'
import { unrefValue } from '../utils'
import { readRequestCache, shareRequest, subscribeRequestCache, writeRequestCache } from './cache'
import { createRequestScheduler } from './scheduler'
import { RequestCanceledError } from './types'

type Timer = ReturnType<typeof setTimeout>

interface Execution {
  cancel: () => void
}

/** service 模式独立管理重试和定时器，不改变下载、上传和旧请求的状态机。 */
export function useServiceRequest<TRaw, P extends unknown[], T = TRaw>(
  service: UseRequestService<TRaw, P>,
  options: UseRequestServiceOptions<T, P, TRaw> = {},
): UseRequestResult<T, P> {
  const data = (isRef(options.initialData)
    ? options.initialData
    : (options.shallow === false
        ? ref
        : shallowRef)(options.initialData)) as Ref<T | undefined>
  const loading = ref(false)
  const error = shallowRef<unknown>()
  const params = shallowRef(options.defaultParams ?? []) as ShallowRef<P | []>
  const task = shallowRef<UniApp.RequestTask>()
  let lastParams = options.defaultParams ?? [] as unknown as P
  let active: Execution | undefined
  let disposed = false
  let generation = 0
  let visible = true
  let polling = false
  let pollingErrors = 0
  let pollTimer: Timer | undefined
  let retryTimer: Timer | undefined
  let lastFocus = Number.NEGATIVE_INFINITY
  let cacheKey: string | undefined
  let unsubscribe: (() => void) | undefined

  const ready = (): boolean => unrefValue(options.ready ?? true)
  const interval = (): number => unrefValue(options.pollingInterval ?? 0)

  function stopCacheSync(): void {
    unsubscribe?.()
    unsubscribe = undefined
  }

  function selectCache(args: P): string | undefined {
    const key = typeof options.cacheKey === 'function'
      ? options.cacheKey(args)
      : options.cacheKey
    // cancel 会移除订阅。同一个 key 再次执行时也需要重新绑定。
    if (cacheKey === (key ?? undefined) && (cacheKey === undefined || unsubscribe)) {
      return cacheKey
    }
    stopCacheSync()
    cacheKey = key ?? undefined
    if (cacheKey !== undefined) {
      unsubscribe = subscribeRequestCache(cacheKey, (entry) => {
        if (!disposed) {
          data.value = entry.data as T
        }
      })
    }
    return cacheKey
  }

  function clearTimers(): void {
    clearTimeout(pollTimer)
    clearTimeout(retryTimer)
    pollTimer = undefined
    retryTimer = undefined
  }

  function schedulePoll(): void {
    clearTimeout(pollTimer)
    const limit = options.pollingErrorRetryCount ?? -1
    if (disposed || !polling || !ready() || interval() <= 0
      || (!visible && options.pollingWhenHidden === false)
      || (limit >= 0 && pollingErrors > limit)) {
      return
    }
    pollTimer = setTimeout(() => {
      pollTimer = undefined
      background(lastParams)
    }, interval())
  }

  function background(args: P, retry = 0): void {
    void execute(args, retry).catch(() => {})
  }

  function execute(args: P, retry = 0): Promise<T> {
    if (disposed || !ready()) {
      return Promise.reject(new RequestCanceledError(disposed ? '请求作用域已销毁' : '请求尚未就绪'))
    }
    clearTimers()
    const currentGeneration = ++generation
    // 在中止底层 task 前失效旧执行，避免同步 fail 改写新状态。
    active?.cancel()
    lastParams = args
    params.value = args
    error.value = undefined
    task.value = undefined
    polling = true

    let settled = false
    let execution: Execution
    let release: ((abort?: boolean) => void) | undefined
    let loadingTimer: Timer | undefined
    const promise = new Promise<T>((resolve, reject) => {
      // Promise 执行器同步运行，让 watchEffect 能收集 service 的同步依赖。
      const delay = unrefValue(options.loadingDelay ?? 0)
      loading.value = delay <= 0
      if (delay > 0) {
        loadingTimer = setTimeout(() => {
          if (!settled) {
            loading.value = true
          }
        }, delay)
      }

      function finish(): void {
        settled = true
        clearTimeout(loadingTimer)
        loading.value = false
        release?.()
        if (active === execution) {
          active = undefined
        }
      }

      // 执行器内先建立句柄。同步回调和同步抛错也可以安全取消。
      execution = {
        cancel: () => {
          if (settled) {
            return
          }
          settled = true
          clearTimeout(loadingTimer)
          loading.value = false
          reject(new RequestCanceledError())
          release?.(true)
          if (active === execution) {
            active = undefined
          }
        },
      }
      active = execution

      function success(value: T, key: string | undefined, cached = false): void {
        if (settled) {
          return
        }
        finish()
        data.value = value
        pollingErrors = 0
        try {
          if (key !== undefined && !cached) {
            writeRequestCache(key, {
              data: value,
              params: args,
              time: Date.now(),
            }, options.cacheTime ?? 300000)
          }
          options.onSuccess?.(value, args)
          options.onFinally?.(args, value, undefined)
          resolve(value)
        }
        catch (reason) {
          reject(reason)
        }
        // 回调可能已启动另一次请求或调用 cancel。
        if (generation === currentGeneration) {
          schedulePoll()
        }
      }

      function failure(reason: unknown): void {
        if (settled) {
          return
        }
        finish()
        error.value = reason
        pollingErrors += 1
        try {
          options.onError?.(reason, args)
          options.onFinally?.(args, undefined, reason)
        }
        catch (callbackError) {
          reject(callbackError)
          return
        }
        reject(reason)
        if (generation !== currentGeneration || disposed || !polling) {
          return
        }
        const retries = options.retryCount ?? 0
        if (retries < 0 || retry < retries) {
          retryTimer = setTimeout(() => {
            retryTimer = undefined
            background(args, retry + 1)
          }, options.retryInterval ?? Math.min(1000 * 2 ** (retry + 1), 30000))
        }
        else {
          schedulePoll()
        }
      }

      try {
        options.onBefore?.(args)
        if (settled) {
          return
        }
        const key = selectCache(args)
        const cached = key === undefined
          ? undefined
          : readRequestCache(key)
        if (cached) {
          data.value = cached.data as T
          const stale = options.staleTime ?? 0
          if (stale < 0 || (stale > 0 && Date.now() - cached.time < stale)) {
            success(cached.data as T, key, true)
            return
          }
        }
        const request = shareRequest(key, () => service(...args))
        release = request.release
        // service 可以同步触发 cancel 或新的执行。
        if (settled) {
          void request.promise.catch(() => {})
          release(true)
          return
        }
        task.value = request.promise.task
        void request.promise.then((raw) => {
          if (settled) {
            return
          }
          try {
            success(options.formatResult
              ? options.formatResult(raw)
              : raw as unknown as T, key)
          }
          catch (reason) {
            failure(reason)
          }
        }, failure)
      }
      catch (reason) {
        failure(reason)
      }
    })
    // 保留独立的原生 Promise。每次调用只等待本次执行。
    return promise
  }

  const runScheduler = createRequestScheduler<T, P>((...args) => execute(args), options)

  function runAsync(...args: P): Promise<T> {
    if (disposed || !ready()) {
      return Promise.reject(new RequestCanceledError())
    }
    // 新调用入队时就失效旧的后台调度，不等防抖或节流结束。
    // 回调里排队新请求时，旧执行也不能在回调结束后重新安排重试。
    generation += 1
    clearTimers()
    pollingErrors = 0
    return runScheduler.schedule(...args)
  }

  function run(...args: P): void {
    void runAsync(...args).catch(() => {})
  }

  function cancel(): void {
    generation += 1
    polling = false
    clearTimers()
    // 先断开缓存同步，其他使用者完成共享请求时不能回写本实例。
    stopCacheSync()
    runScheduler.cancel()
    active?.cancel()
    loading.value = false
  }

  function mutate(value?: T | ((oldData: T | undefined) => T | undefined)): void {
    const next = typeof value === 'function'
      ? (value as (oldData: T | undefined) => T | undefined)(data.value)
      : value
    data.value = next
    const key = selectCache(lastParams)
    if (key !== undefined) {
      writeRequestCache(key, {
        data: next,
        params: lastParams,
        time: Date.now(),
      }, options.cacheTime ?? 300000)
    }
  }

  // 恢复上次参数。动态 key 由本次参数决定。
  const initialKey = selectCache(lastParams)
  const initialCache = initialKey === undefined
    ? undefined
    : readRequestCache(initialKey)
  if (initialCache) {
    data.value = initialCache.data as T
    lastParams = initialCache.params as P
    params.value = lastParams
  }

  const stops: (() => void)[] = []
  if (!options.manual) {
    if (options.refreshDeps === true) {
      stops.push(watchEffect(() => {
        if (ready()) {
          run(...lastParams)
        }
        else {
          cancel()
        }
      }))
    }
    else {
      const deps = Array.isArray(options.refreshDeps)
        ? options.refreshDeps
        : []
      stops.push(watch([ready, ...deps], ([value], previous) => {
        if (!value) {
          cancel()
          return
        }
        if (!previous.length) {
          run(...lastParams)
        }
        else if (!previous[0]) {
          run(...(options.defaultParams ?? lastParams))
        }
        else if (options.refreshDepsAction) {
          options.refreshDepsAction()
        }
        else {
          run(...lastParams)
        }
      }, { immediate: true, deep: true }))
    }
  }
  else {
    stops.push(watch(ready, (value) => {
      if (!value) {
        cancel()
      }
    }))
  }

  stops.push(watch(interval, () => {
    if (!active) {
      schedulePoll()
    }
  }))

  let pageVisible = true
  let appVisible = true

  function updateVisibility(): void {
    const wasVisible = visible
    visible = pageVisible && appVisible
    if (!visible) {
      if (options.pollingWhenHidden === false) {
        clearTimeout(pollTimer)
        pollTimer = undefined
      }
      return
    }
    const resume = !wasVisible && polling && options.pollingWhenHidden === false && interval() > 0
    const now = Date.now()
    const focus = unrefValue(options.refreshOnWindowFocus ?? false)
      && now - lastFocus >= unrefValue(options.focusTimespan ?? 5000)
    if (!disposed && ready() && !active && (resume || focus)) {
      lastFocus = now
      run(...lastParams)
    }
  }

  function pageShow(): void {
    pageVisible = true
    updateVisibility()
  }

  function pageHide(): void {
    pageVisible = false
    updateVisibility()
  }

  function appShow(): void {
    appVisible = true
    updateVisibility()
  }

  function appHide(): void {
    appVisible = false
    updateVisibility()
  }

  const lifecycle = options.pollingInterval !== undefined || options.refreshOnWindowFocus !== undefined
  if (lifecycle) {
    if (getCurrentInstance()) {
      onShow(pageShow)
      onHide(pageHide)
    }
    uni.onAppShow?.(appShow)
    uni.onAppHide?.(appHide)
  }

  tryOnScopeDispose(() => {
    disposed = true
    cancel()
    stops.forEach(stop => stop())
    if (lifecycle) {
      uni.offAppShow?.(appShow)
      uni.offAppHide?.(appHide)
    }
  })

  return {
    data,
    loading,
    error,
    params,
    task,
    run,
    runAsync,
    refresh: () => run(...lastParams),
    refreshAsync: () => runAsync(...lastParams),
    cancel,
    mutate,
  }
}
