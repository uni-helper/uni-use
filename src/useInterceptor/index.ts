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
function wrappMethod(method: UniMethod): Uni[UniMethod] {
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
  uni[method] = ((...args: Parameters<FN>) => {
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

    /**
     * 判断函数是否符合异步函数的参数
     * 含 success / fail / complete 的调用不返回 Promise
     * @see https://uniapp.dcloud.net.cn/api/#api-promise-%E5%8C%96
     */
    const hasAsyncOption = args.length === 1 && ((args[0] as any).success || (args[0] as any).fail || (args[0] as any).complete)

    if (hasAsyncOption) {
      // 克隆一份再挂回调。避免修改调用方复用的对象。
      const opt = { ...args[0] }

      const oldSuccess = opt.success
      opt.success = (result: any) => {
        for (const interceptor of effectInterceptors) {
          interceptor.success && interceptor.success(result)
        }
        oldSuccess && oldSuccess(result)
      }

      const oldFail = opt.fail
      opt.fail = (err: any) => {
        for (const interceptor of effectInterceptors) {
          interceptor.fail && interceptor.fail(err)
        }
        oldFail && oldFail(err)
      }

      const oldComplete = opt.complete
      opt.complete = () => {
        for (const interceptor of effectInterceptors) {
          interceptor.complete && interceptor.complete()
        }
        oldComplete && oldComplete()
      }

      return (origin as any)(opt) // 保持和官方一致，不返回promise
    }
    else {
      try {
        const result = (origin as any)(...args)

        // 是 Promise
        if (isThenable(result)) {
          // 返回值是 Promise 时，把回调挂在它上面，并直接返回。
          return result.then((res: any) => {
            for (const interceptor of effectInterceptors) {
              interceptor.success && interceptor.success(res)
            }
            return res
          }).catch((err: any) => {
            for (const interceptor of effectInterceptors) {
              interceptor.fail && interceptor.fail(err)
            }
            return err
          })
        }

        // 不是 Promise 且没有报错。执行 success 回调。
        for (const interceptor of effectInterceptors) {
          interceptor.success && interceptor.success(result)
        }

        return result
      }
      catch (err: any) { // only catch for not thenable
        // 不是 Promise 且报错。执行 fail 回调。
        for (const interceptor of effectInterceptors) {
          interceptor.fail && interceptor.fail(err)
        }
      }
      finally { // finally for ALL (thenable and normal)
        // 无论是否 Promise 都执行 complete 回调。
        for (const interceptor of effectInterceptors) {
          interceptor.complete && interceptor.complete()
        }
      }
    }
  }) as any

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
  wrappMethod(method)

  globalInterceptors[method] = globalInterceptors[method] || {}
  const key = Math.random().toString(36).slice(-8)
  globalInterceptors[method][key] = interceptor

  const stop = (): void => {
    delete globalInterceptors[method][key]
  }

  tryOnScopeDispose(stop)

  return stop
}
