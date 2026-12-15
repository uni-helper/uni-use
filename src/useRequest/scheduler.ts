import type { UseRequestServiceOptions } from './types'
import { unrefValue } from '../utils'
import { RequestCanceledError } from './types'

type Timer = ReturnType<typeof setTimeout>

/** 防抖和节流共享等待队列。合并的调用都收到最后一次执行的结果。 */
export function createRequestScheduler<T, P extends unknown[]>(
  invoke: (...params: P) => Promise<T>,
  options: UseRequestServiceOptions<T, P, any>,
): { schedule: (...params: P) => Promise<T>, cancel: () => void } {
  let timer: Timer | undefined
  let maxTimer: Timer | undefined
  let latest: P | undefined
  let lastPromise: Promise<T> | undefined
  let throttleWindow = 0
  let waiting: { resolve: (value: T) => void, reject: (error: unknown) => void }[] = []

  function clear(): void {
    clearTimeout(timer)
    clearTimeout(maxTimer)
    timer = undefined
    maxTimer = undefined
  }

  function flush(): void {
    clear()
    const batch = waiting
    waiting = []
    const args = latest
    latest = undefined
    if (!args || !batch.length) {
      return
    }
    if (throttleWindow > 0) {
      timer = setTimeout(flush, throttleWindow)
    }
    lastPromise = invoke(...args)
    void lastPromise.then(
      value => batch.forEach(item => item.resolve(value)),
      error => batch.forEach(item => item.reject(error)),
    )
  }

  function schedule(...args: P): Promise<T> {
    const debounce = unrefValue(options.debounceWait ?? 0)
    const throttle = unrefValue(options.throttleWait ?? 0)
    if (debounce > 0 && throttle > 0) {
      return Promise.reject(new TypeError('防抖和节流不能同时启用'))
    }
    const isDebounce = debounce > 0
    throttleWindow = isDebounce ? 0 : throttle
    const wait = isDebounce ? debounce : throttle
    if (wait <= 0) {
      clear()
      const batch = waiting
      waiting = []
      latest = undefined
      lastPromise = invoke(...args)
      void lastPromise.then(
        value => batch.forEach(item => item.resolve(value)),
        error => batch.forEach(item => item.reject(error)),
      )
      return lastPromise
    }
    const leading = unrefValue((isDebounce ? options.debounceLeading : options.throttleLeading) ?? !isDebounce)
    const trailing = unrefValue((isDebounce ? options.debounceTrailing : options.throttleTrailing) ?? true)
    if (!leading && !trailing) {
      return Promise.reject(new RequestCanceledError('防抖或节流禁用了两端执行'))
    }
    const idle = timer === undefined
    if (isDebounce) {
      clearTimeout(timer)
    }
    if (idle || isDebounce) {
      timer = setTimeout(flush, wait)
    }
    const maxWait = unrefValue(options.debounceMaxWait ?? 0)
    if (isDebounce && !maxTimer && maxWait > 0) {
      maxTimer = setTimeout(flush, Math.max(wait, maxWait))
    }
    if (idle && leading) {
      lastPromise = invoke(...args)
      return lastPromise
    }
    if (!trailing) {
      return lastPromise ?? Promise.reject(new RequestCanceledError())
    }
    latest = args
    const promise = new Promise<T>((resolve, reject) => waiting.push({ resolve, reject }))
    return promise
  }

  function cancel(): void {
    clear()
    latest = undefined
    lastPromise = undefined
    const batch = waiting
    waiting = []
    batch.forEach(item => item.reject(new RequestCanceledError()))
  }

  return { schedule, cancel }
}
