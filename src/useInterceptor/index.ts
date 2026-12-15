import { tryOnScopeDispose } from '../tryOnScopeDispose'
import { isThenable } from '../utils'

type FunctionKeys<T> = {
  // eslint-disable-next-line ts/no-unsafe-function-type
  [K in keyof T]: T[K] extends Function ? K : never;
}[keyof T]

type UniMethod = FunctionKeys<Uni>

export interface InterceptorOptions<F extends UniMethod = UniMethod> {
  /** 返回 false 时终止执行 */
  invoke?: (args: Parameters<Uni[F]>) => void | boolean

  success?: Parameters<Uni[F]>[0]['success'] | ReturnType<Uni[F]>

  fail?: Parameters<Uni[F]>[0]['fail'] | ((err: any) => void)

  complete?: Parameters<Uni[F]>[0]['complete'] | (() => void)
}

const globalInterceptors: Record<string, Record<string, InterceptorOptions>> = {}
const originMethods = {} as Record<UniMethod, any>

/**
 * 包装 uni-app 方法，加入拦截器功能
 *
 * @param method 方法名
 * @returns 包装后的方法
 */
function wrapMethod(method: UniMethod): Uni[UniMethod] {
  // 已包装过时不重复包装
  if (method in originMethods) {
    // 直接返回现有方法
    return uni[method]
  }

  // 保存原始方法
  const origin = uni[method]
  originMethods[method] = origin
  // 原函数的类型
  type FN = typeof origin

  // 包装函数
  const uniRecord = uni as unknown as Record<string, unknown>
  uniRecord[method] = (...args: Parameters<FN>) => {
    // 取当前方法的拦截器
    const interceptors = globalInterceptors[method] || {}
    // 本次生效的拦截器
    const effectInterceptors: InterceptorOptions<UniMethod>[] = []

    // invoke 在函数执行前运行。返回 false 时跳过本拦截器的后续回调。
    for (const [_key, interceptor] of Object.entries(interceptors)) {
      if (interceptor.invoke && interceptor.invoke(args) === false) {
        continue
      }

      effectInterceptors.push(interceptor)
    }

    const invokeInterceptors = (
      name: 'success' | 'fail' | 'complete',
      ...callbackArgs: unknown[]
    ): void => {
      for (const interceptor of effectInterceptors) {
        const callback = interceptor[name]
        if (typeof callback === 'function') {
          const call = callback as (...args: unknown[]) => unknown
          call(...callbackArgs)
        }
      }
    }

    /**
     * 判断函数是否符合异步函数的参数
     * 含 success / fail / complete 的调用不返回 Promise
     * @see https://uniapp.dcloud.net.cn/api/#api-promise-%E5%8C%96
     */
    const firstArg: unknown = args[0]
    if (
      args.length === 1
      && typeof firstArg === 'object'
      && firstArg !== null
      && (
        ('success' in firstArg && Boolean(firstArg.success))
        || ('fail' in firstArg && Boolean(firstArg.fail))
        || ('complete' in firstArg && Boolean(firstArg.complete))
      )
    ) {
      // 克隆一份再挂回调。避免修改调用方复用的对象。
      const opt: Record<string, unknown> = { ...firstArg }

      const oldSuccess = opt.success
      opt.success = (...callbackArgs: unknown[]) => {
        invokeInterceptors('success', callbackArgs[0])
        if (typeof oldSuccess === 'function') {
          const callback = oldSuccess as (...args: unknown[]) => unknown
          callback(...callbackArgs)
        }
      }

      const oldFail = opt.fail
      opt.fail = (...callbackArgs: unknown[]) => {
        invokeInterceptors('fail', callbackArgs[0])
        if (typeof oldFail === 'function') {
          const callback = oldFail as (...args: unknown[]) => unknown
          callback(...callbackArgs)
        }
      }

      const oldComplete = opt.complete
      opt.complete = (...callbackArgs: unknown[]) => {
        invokeInterceptors('complete')
        if (typeof oldComplete === 'function') {
          const callback = oldComplete as (...args: unknown[]) => unknown
          callback(...callbackArgs)
        }
      }

      const callOrigin = origin as unknown as (options: Record<string, unknown>) => unknown
      return callOrigin(opt)
    }

    let result: unknown
    try {
      const callOrigin = origin as unknown as (...callArgs: Parameters<FN>) => unknown
      result = callOrigin(...args)
    }
    catch (error) {
      try {
        invokeInterceptors('fail', error)
      }
      finally {
        invokeInterceptors('complete')
      }
      throw error
    }

    if (isThenable(result)) {
      return Promise.resolve(result).then(
        (res: unknown) => {
          invokeInterceptors('success', res)
          return res
        },
        (error: unknown) => {
          invokeInterceptors('fail', error)
          throw error
        },
      ).finally(() => {
        invokeInterceptors('complete')
      })
    }

    try {
      invokeInterceptors('success', result)
      return result
    }
    finally {
      invokeInterceptors('complete')
    }
  }

  return uni[method]
}

/**
 * 注册拦截器
 *
 * 活跃的 effect 作用域停止时自动移除。
 *
 * https://cn.vuejs.org/api/reactivity-advanced.html#effectscope
 */
export function useInterceptor<F extends UniMethod>(method: F, interceptor: InterceptorOptions<F>): () => void {
  // 包装函数并注入拦截器
  wrapMethod(method)

  globalInterceptors[method] = globalInterceptors[method] || {}
  const key = Math.random().toString(36).slice(-8)
  globalInterceptors[method][key] = interceptor

  const stop = (): void => {
    delete globalInterceptors[method][key]
  }

  tryOnScopeDispose(stop)

  return stop
}
