import type { UniStorageSyncLike } from '../src/useStorageSync'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useInterceptor } from '../src/useInterceptor'
import { useStorageSync } from '../src/useStorageSync'
import { useSetup } from './index'

describe('useStorageSync', () => {
  afterEach(() => {
    uni.clearStorageSync()
  })

  it('缺失 key 时使用初始值', () => {
    const numberKey = 'sync-missing-number'
    const booleanKey = 'sync-missing-boolean'
    uni.removeStorageSync(numberKey)
    uni.removeStorageSync(booleanKey)

    expect(useStorageSync(numberKey, 42).value).toBe(42)
    expect(useStorageSync(booleanKey, true).value).toBe(true)
  })

  it('自定义 storage 缺少存在性判断时，空字符串按缺失处理', () => {
    const key = 'sync-custom-missing'
    const storage: UniStorageSyncLike = {
      getStorageSync: (() => '') as UniStorageSyncLike['getStorageSync'],
      setStorageSync: () => {},
      removeStorageSync: () => {},
    }

    expect(useStorageSync(key, 42, { storage }).value).toBe(42)
  })

  it('已读取对象的嵌套修改会写入 storage', () => {
    const key = 'sync-nested'
    uni.setStorageSync(key, '{"nested":1}')

    const vm = useSetup(() => ({
      ref: useStorageSync(key, { nested: 0 }),
    }))
    expect(vm.ref).toEqual({ nested: 1 })

    vm.ref.nested = 2
    expect(uni.getStorageSync(key)).toBe('{"nested":2}')
    vm.unmount()
  })

  it('已存储的空字符串不会回退到初始值', () => {
    const key = 'sync-empty-string'
    uni.setStorageSync(key, '')

    expect(useStorageSync(key, 'default').value).toBe('')
  })

  it('后安装的 setStorageSync 拦截器可以拦截写入', () => {
    const key = 'sync-late-interceptor'
    uni.removeStorageSync(key)
    const storage = useStorageSync(key, 'a')
    const invoke = vi.fn()
    const stop = useInterceptor('setStorageSync', { invoke })

    storage.value = 'b'

    expect(invoke).toHaveBeenCalled()
    stop()
  })

  it('卸载后释放共享数据，新实例重新读取 storage', () => {
    const key = 'sync-scope'
    const vm = useSetup(() => ({
      ref: useStorageSync(key, 'a'),
    }))
    vm.ref = 'b'
    vm.unmount()

    const getSpy = vi.spyOn(uni, 'getStorageSync')
    const vm2 = useSetup(() => ({
      ref: useStorageSync(key, 'a'),
    }))

    expect(vm2.ref).toBe('b')
    expect(getSpy).toHaveBeenCalledWith(key)
    vm2.unmount()
    getSpy.mockRestore()
  })
})
