import { describe, expect, it, vi } from 'vitest'
import { useInterceptor } from '../src/useInterceptor'

describe('useInterceptor', () => {
  it('export module', () => {
    expect(useInterceptor).toBeDefined()
  })

  it('invoke args', async () => {
    const key = 'custom-key'

    const stop = useInterceptor('getStorage', {
      invoke: (args) => {
        expect(args[0].key).toBe(key)
      },
    })

    await uni.getStorage({ key }).catch(() => {
      // 该 key 不存在。只验证 invoke 参数。
    })

    stop()
  })

  it('return value ASYNC', () => {
    const key = 'custom-key'

    uni.setStorageSync(key, 'a')

    const stop = useInterceptor('getStorage', {
      invoke: (args) => {
        expect(args[0].key).toBe(key)
      },
    })

    const returnVal = uni.getStorage({ key })

    expect(returnVal.then).toBeDefined()

    returnVal.then((val: any) => {
      expect(val).toStrictEqual({
        data: 'a',
        errMsg: 'getStorage:ok',
      })
    })

    stop()
  })

  it('return value SYNC', () => {
    const key = 'custom-key'

    uni.setStorageSync(key, 'b')

    const stop = useInterceptor('getStorageSync', {
      invoke: (args) => {
        expect(args[0]).toBe(key)
      },
    })

    const returnVal = uni.getStorageSync(key)

    expect(returnVal).toBe('b')

    stop()
  })
})

describe('useInterceptor 回调', () => {
  it('同步接口正常返回时不调用 fail', () => {
    const fail = vi.fn()
    const stop = useInterceptor('setStorageSync', { fail })

    uni.setStorageSync('interceptor-sync', 'a')

    expect(fail).not.toHaveBeenCalled()

    stop()
  })

  it('不修改调用方传入的 options', () => {
    const stop = useInterceptor('getStorage', {})
    const success = vi.fn()
    const options = { key: 'interceptor-options', success }

    uni.getStorage(options)

    expect(options.success).toBe(success)

    stop()
  })

  it('同步异常会继续抛给调用方', () => {
    const uniRecord = uni as unknown as Record<string, unknown>
    uniRecord.testThrowSync = () => {
      throw new Error('boom')
    }
    const fail = vi.fn()
    const stop = useInterceptor('testThrowSync' as never, { fail })

    expect(() => {
      const wrapper = uniRecord.testThrowSync as () => void
      wrapper()
    }).toThrow('boom')
    expect(fail).toHaveBeenCalled()

    stop()
    delete uniRecord.testThrowSync
  })

  it('promise 拒绝会继续传给调用方，complete 在失败回调之后执行', async () => {
    const order: string[] = []
    const stop = useInterceptor('getStorage', {
      fail: () => {
        order.push('fail')
      },
      complete: () => {
        order.push('complete')
      },
    })

    const promise = uni.getStorage({ key: 'interceptor-missing-key' })
    await expect(promise).rejects.toThrow()
    expect(order).toEqual(['fail', 'complete'])

    stop()
  })

  it('调用方 complete 回调能收到结果参数', async () => {
    const key = 'interceptor-complete-arg'
    uni.setStorageSync(key, 'value')
    const stop = useInterceptor('getStorage', {})

    const { promise, resolve } = Promise.withResolvers<unknown>()
    uni.getStorage({
      key,
      success: () => {},
      complete: res => resolve(res),
    })
    const result = await promise

    expect(result).toBeDefined()
    expect(result).toHaveProperty('errMsg')

    stop()
  })

  it('参数为 null 时不会读取回调属性而抛错', () => {
    const uniRecord = uni as unknown as Record<string, unknown>
    uniRecord.testNullArgSync = (_value: unknown) => 'ok'
    const invoke = vi.fn()
    const stop = useInterceptor('testNullArgSync' as never, { invoke })

    const wrapper = uniRecord.testNullArgSync as (value: unknown) => unknown
    expect(wrapper(null)).toBe('ok')
    expect(invoke).toHaveBeenCalled()

    stop()
    delete uniRecord.testNullArgSync
  })
})
