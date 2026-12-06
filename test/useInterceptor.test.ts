import { describe, expect, it, vi } from 'vitest'
import { useInterceptor } from '../src/useInterceptor'

describe('useInterceptor', () => {
  it('export module', () => {
    expect(useInterceptor).toBeDefined()
  })

  it('invoke args', () => {
    const key = 'custom-key'

    const stop = useInterceptor('getStorage', {
      invoke: (args) => {
        expect(args[0].key).toBe(key)
      },
    })

    uni.getStorage({ key })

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
})
