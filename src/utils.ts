import type { Ref, WatchSource, WatchStopHandle } from 'vue'
import type {
  ConfigurableEventFilter,
  ConfigurableFlush,
  EventFilter,
  Fn,
  MaybeComputedRef,
  TryOptions,
} from './types'
import { computed, getCurrentInstance, isRef, onMounted, ref, unref, watch } from 'vue'
import { tryOnScopeDispose } from './tryOnScopeDispose'
import { useRouter } from './useRouter'

/**
 * 判断值是否为字符串
 *
 * @param val 待判断的值
 * @returns 是字符串时返回 true，否则返回 false
 */
export function isString(val: unknown): val is string {
  return typeof val === 'string'
}

/**
 * 判断值是否为函数
 *
 * @template T 函数类型
 * @param val 待判断的值
 * @returns 是函数时返回 true，否则返回 false
 */
export function isFunction<T extends (...args: any[]) => any>(val: any): val is T {
  return typeof val === 'function'
}

/**
 * 空函数。它不执行任何操作。
 */
export function noop(): void {}

/**
 * 解析相对路径
 *
 * 目标路径以 / 开头时直接返回。当前路径缺失时读取当前页面路由。
 *
 * @param target 目标路径，不含域名
 * @param current 当前路径，不含域名，默认取当前页面路由
 * @returns 解析后的路径
 * @throws 当前路径不存在时抛出错误
 */
export function pathResolve(target: string, current?: string): string {
  // 如果目标路径已经是绝对路径，则直接返回
  if (target.startsWith('/')) {
    return target
  }

  // 如果当前路径未定义，则从路由中获取当前路径
  if (!current) {
    const { currentUrl } = useRouter()
    current = currentUrl.value
  }

  // 如果当前路径未定义，则抛出错误
  if (!current) {
    throw new Error('The current path is undefined and cannot be found.')
  }

  // 如果目标路径为空，则直接返回当前路径
  if (!target) {
    return current
  }

  // 如果目标路径以 ./ 开头，则递归调用 pathResolve 函数，将当前路径作为新的当前路径
  if (target.startsWith('./')) {
    return pathResolve(target.slice(2), current)
  }

  // 获取当前路径的页面路径
  let currentPaths: string[] = []
  if (current.endsWith('/')) {
    currentPaths = current.split('/').filter(part => part !== '' && part !== '.')
  }
  else {
    currentPaths = current.split('/')
    currentPaths.pop() // 去除最后的页面路径
    currentPaths = currentPaths.filter(part => part !== '' && part !== '.')
  }

  // 获取目标路径的页面路径和页面
  let targetPaths: string[] = []
  let targetPage = ''
  if (target.endsWith('/')) {
    targetPaths = target.split('/').filter(part => part !== '' && part !== '.')
  }
  else {
    targetPaths = target.split('/')
    targetPage = targetPaths.pop() || '' // 去除最后的页面路径
    targetPaths = targetPaths.filter(part => part !== '' && part !== '.')
  }

  // 合并路径
  const paths = [
    ...currentPaths,
    ...targetPaths,
  ]
  const finalPaths: string[] = []
  for (const p of paths) {
    if (p === '..') {
      finalPaths.pop()
    }
    else {
      finalPaths.push(p)
    }
  }

  // 返回最终路径
  return `/${finalPaths.join('/')}/${targetPage}`
}

/**
 * 等待一段时间
 *
 * @param ms 等待时长，单位毫秒，默认 0
 * @returns 等待结束后 resolve
 */
export function sleep(ms = 0): Promise<void> {
  return new Promise<void>(resolve => setTimeout(resolve, ms))
}

/**
 * 按间隔重试，直到绑定成功或用完次数
 *
 * @param bind 执行一次绑定，成功返回 true
 * @param options 重试次数和间隔
 * @returns 绑定成功返回 true
 */
export async function retryBind(bind: () => boolean, options: TryOptions = {}): Promise<boolean> {
  const { retry = 3, interval = 500 } = options
  for (let circle = 1; circle <= retry; circle++) {
    if (bind()) {
      return true
    }
    if (circle < retry) {
      await sleep(interval)
    }
  }
  return false
}

/**
 * 判断一个值是否带 then 方法
 *
 * 同步接口返回 undefined，不能直接读 then
 *
 * @param value 待判断的值
 * @returns 带 then 方法时返回 true
 */
export function isThenable(value: unknown): boolean {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    return false
  }
  return 'then' in value && typeof value.then === 'function'
}

/**
 * 包装函数，让它只执行一次
 *
 * @param fn 原始函数
 * @returns 新函数。它只在第一次调用时执行 fn，后续调用返回第一次的结果
 */
export function once<F extends (...args: any[]) => any>(fn: F, ctx: unknown = null): F {
  let res: any
  let f: typeof fn | undefined = fn

  // 返回包装后的函数，确保原始函数只执行一次
  return ((...args) => {
    if (f) {
      res = f.apply(ctx, args)
      f = undefined // 执行一次就设为 undefined
    }
    return res
  }) as F
}

/**
 * 读取 MaybeRefOrGetter 的当前值
 *
 * 替代 `@vueuse/core` 的 `resolveUnref`。该函数从 v14 起移除。
 *
 * @param value ref、getter 或普通值
 * @returns 当前值
 */
export function unrefValue<T>(value: MaybeComputedRef<T>): T {
  return isFunction(value)
    ? value()
    : unref(value)
}

/**
 * 把 MaybeRefOrGetter 转成 Ref
 *
 * getter 会转成 computed。替代 `@vueuse/core` 的 `resolveRef`。该函数从 v14 起移除。
 *
 * @param value ref、getter 或普通值
 * @returns 对应的 ref
 */
export function toValueRef<T>(value: MaybeComputedRef<T>): Ref<T> {
  if (isFunction(value)) {
    return computed(value)
  }
  return isRef(value)
    ? value
    : (ref(value) as Ref<T>)
}

/**
 * 在组件里注册 onMounted，在组件外立即执行
 *
 * @param fn 要执行的函数
 */
export function tryOnMounted(fn: Fn): void {
  if (getCurrentInstance()) {
    onMounted(fn)
  }
  else {
    fn()
  }
}

/**
 * 按 eventFilter 包装回调
 *
 * 包装后的回调返回 Promise。filter 可以据此防抖、节流或丢弃本次触发。
 */
function createFilterWrapper<T extends Fn>(filter: EventFilter, fn: T): T {
  return function (this: unknown, ...args: Parameters<T>) {
    return new Promise((resolve, reject) => {
      Promise.resolve(filter(() => fn.apply(this, args)))
        .then(resolve)
        .catch(reject)
    })
  } as T
}

/**
 * 带 eventFilter 的 watch
 *
 * 替代 `@vueuse/core` 的 `watchWithFilter`。
 *
 * @param source 监听源
 * @param cb 回调
 * @param options 除 eventFilter 外的选项直接传给 watch
 * @returns 停止监听的函数
 */
export function watchWithFilter<T>(
  source: WatchSource<T>,
  cb: (value: T, oldValue: T | undefined) => unknown,
  options: ConfigurableEventFilter & ConfigurableFlush & { deep?: boolean, immediate?: boolean } = {},
): WatchStopHandle {
  const { eventFilter, ...watchOptions } = options
  const filtered = createFilterWrapper(eventFilter ?? (invoke => invoke()), cb)
  // watch 的重载要求回调签名匹配。这里的包装由 createFilterWrapper 保证。
  return watch(source, filtered as unknown as (value: T, oldValue: T | undefined) => void, watchOptions)
}

/**
 * 等待监听源变成指定值
 *
 * 替代 `@vueuse/core` 的 `until(source).toBe(value)`。
 *
 * @param source 监听源
 * @param value 目标值，按 `===` 比较
 * @returns 值命中目标时 resolve
 */
export function waitFor<T>(source: WatchSource<T>, value: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false
    // immediate 可能同步命中，此时 watch 还没有返回句柄
    const handle: { stop?: WatchStopHandle } = {}
    handle.stop = watch(source, (current) => {
      if (current !== value) {
        return
      }
      settled = true
      handle.stop?.()
      resolve(current)
    }, {
      flush: 'sync',
      immediate: true,
    })
    if (settled) {
      handle.stop()
    }
  })
}

/**
 * 带暂停和恢复的 setInterval
 *
 * 组件作用域销毁时自动清理。替代 `@vueuse/core` 的 `useIntervalFn`，只保留本仓库用到的能力。
 *
 * @param cb 每次触发的回调
 * @param interval 间隔毫秒数，小于等于 0 时不启动
 * @param options 配置项
 * @param options.immediate 为 false 时不自动启动，默认 true
 */
export function useIntervalFn(
  cb: () => void,
  interval = 1000,
  options: { immediate?: boolean } = {},
): { pause: () => void, resume: () => void } {
  const { immediate = true } = options
  let timer: NodeJS.Timeout | null = null

  function pause(): void {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function resume(): void {
    if (interval <= 0) {
      return
    }
    pause()
    timer = setInterval(cb, interval)
  }

  if (immediate) {
    resume()
  }

  tryOnScopeDispose(pause)

  return { pause, resume }
}
