import type { UniStorageLike } from '../src/useStorage'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useStorage } from '../src/useStorage'
import { sleep } from '../src/utils'
import { useSetup } from './index'

describe('useStorage', () => {
  const getItemSpy = vi.spyOn(uni, 'getStorage')
  const setItemSpy = vi.spyOn(uni, 'setStorage')

  afterEach(() => {
    uni.clearStorage() // uni 的 interceptor 仅支持异步接口
  })

  it('export module', () => {
    expect(useStorage).toBeDefined()
  })

  it('string', async () => {
    const key = 'string'

    const vm = useSetup(() => {
      const ref = useStorage(key, 'a')
      return { ref }
    })
    expect(vm.ref).toBe('a')
    expect(getItemSpy).toHaveBeenLastCalledWith(expect.objectContaining({ key }))

    vm.ref = 'b'
    await sleep(200)
    expect(vm.ref).toBe('b')
    expect(setItemSpy).toHaveBeenLastCalledWith(expect.objectContaining({ key, data: 'b' }))
  })

  it('number', async () => {
    const key = 'number'

    await sleep(200)
    uni.setStorageSync(key, '0') // 模拟先有值

    await sleep(200)
    const store = useStorage(key, 1) // 再初始化
    expect(store.value).toBe(0)

    store.value = 2
    await sleep(200)
    expect(setItemSpy).toHaveBeenLastCalledWith(expect.objectContaining({ key, data: '2' }))

    store.value = -1
    await sleep(200)
    expect(setItemSpy).toHaveBeenLastCalledWith(expect.objectContaining({ key, data: '-1' }))
  })

  it('boolean', async () => {
    const key = 'boolean'
    const store = useStorage(key, true)
    await sleep(200)
    expect(store.value).toBe(true)
  })

  it('null string', async () => {
    const key = 'null_string'

    uni.setStorage({ key, data: 'null' })

    const store = useStorage(key, null)
    await sleep(200)
    const { data: storedValue } = await uni.getStorage({ key })

    expect(store.value).toBe('null')
    expect(storedValue).toBe('null')
  })

  it('null value', async () => {
    const key = 'null_value'
    uni.removeStorage({ key })

    const store = useStorage(key, null)

    expect(store.value).toBe(null)

    await sleep(200)
    await expect(uni.getStorage({ key })).rejects.toThrowError() // 将storage设为null将自动删除uni storage
  })

  it('undefined value', async () => {
    const key = 'undefined_value'
    uni.removeStorage({ key })

    const store = useStorage(key, undefined)

    expect(store.value).toBe(undefined)

    await sleep(200)
    await expect(uni.getStorage({ key })).rejects.toThrowError() // 将storage设为undefined将自动删除uni storage
  })

  it('remove value', async () => {
    const key = 'remove_value'
    uni.getStorage({ key, data: 'random' })

    const store = useStorage(key, null)

    store.value = null

    await sleep(200)

    expect(store.value).toBe(null)

    await expect(uni.getStorage({ key })).rejects.toThrowError()
  })

  it('卸载时把还在防抖里的修改写进 storage', async () => {
    const key = 'flush_on_unmount'
    const spy = vi.spyOn(uni, 'setStorage')

    const vm = useSetup(() => {
      const ref = useStorage(key, 'a')
      return { ref }
    })

    // setup 返回的 ref 会被组件代理解包。直接赋值。
    vm.ref = 'b'
    // 等 watcher 执行一次。写入进入 100ms 防抖。
    await nextTick()
    // 防抖未结束时就卸载
    vm.unmount()

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ key, data: 'b' }))
  })

  it('同 key 再次调用不覆盖序列化器', async () => {
    const key = 'shared-serializer'
    setItemSpy.mockClear()

    const vm = useSetup(() => {
      const first = useStorage(key, { a: 1 })
      useStorage(key, 'text')
      return { first }
    })
    await sleep(20)

    vm.first = { b: 2 }
    await sleep(200)

    expect(setItemSpy).toHaveBeenLastCalledWith(expect.objectContaining({
      key,
      data: '{"b":2}',
    }))
    vm.unmount()
  })

  it('第一个组件卸载后，同 key 的新组件仍能写入', async () => {
    const key = 'shared-lifecycle'
    setItemSpy.mockClear()

    const vm1 = useSetup(() => ({
      ref: useStorage(key, 'a'),
    }))
    vm1.ref = 'b'
    vm1.unmount()

    const vm2 = useSetup(() => ({
      ref: useStorage(key, 'a'),
    }))
    vm2.ref = 'c'
    await sleep(200)

    expect(setItemSpy).toHaveBeenLastCalledWith(expect.objectContaining({
      key,
      data: 'c',
    }))
    vm2.unmount()
  })

  it('读取对象值后不回写 storage', async () => {
    const key = 'object-sync-no-write'
    uni.setStorageSync(key, '{"a":1}')
    setItemSpy.mockClear()

    const vm = useSetup(() => ({
      ref: useStorage(key, { a: 0 }),
    }))
    await sleep(200)

    expect(vm.ref).toEqual({ a: 1 })
    expect(setItemSpy).not.toHaveBeenCalledWith(expect.objectContaining({ key }))
    vm.unmount()
  })

  it('初始化读取完成前赋值的新值不会被旧结果覆盖', async () => {
    const key = 'read-race'
    const storage: UniStorageLike = {
      getStorage: (options: UniNamespace.GetStorageOptions) => {
        setTimeout(() => options.success?.({ data: 'old' }), 10)
      },
      setStorage: (options: UniNamespace.SetStorageOptions) => {
        options.success?.({ data: options.data })
      },
      removeStorage: (options: UniNamespace.RemoveStorageOptions) => {
        options.success?.({ data: undefined })
      },
    }

    const vm = useSetup(() => {
      const ref = useStorage(key, 'default', { storage })
      ref.value = 'new'
      return { ref }
    })
    await sleep(30)

    expect(vm.ref).toBe('new')
    vm.unmount()
  })

  it('同一 tick 修改已读取对象的嵌套属性会写入 storage', async () => {
    const key = 'object-nested-same-tick'
    const writes: Array<{ key: string, data: string }> = []
    const storage: UniStorageLike = {
      getStorage: (options: UniNamespace.GetStorageOptions) => {
        options.success?.({ data: '{"nested":1}' })
      },
      setStorage: (options: UniNamespace.SetStorageOptions) => {
        const { key: storageKey, data } = options
        const serialized = String(data)
        writes.push({ key: storageKey, data: serialized })
        options.success?.({ data: serialized })
      },
      removeStorage: (options: UniNamespace.RemoveStorageOptions) => {
        options.success?.({ data: undefined })
      },
    }

    const vm = useSetup(() => ({
      ref: useStorage(key, { nested: 0 }, { storage }),
    }))
    vm.ref.nested = 2
    await sleep(200)

    expect(writes).toContainEqual({ key, data: '{"nested":2}' })
    vm.unmount()
  })

  it('外部 clearStorage 和 clearStorageSync 不回写 removeStorage', async () => {
    const asyncKey = 'clear-once'
    const syncKey = 'clear-sync-once'
    const removeSpy = vi.spyOn(uni, 'removeStorage')
    const removeSyncSpy = vi.spyOn(uni, 'removeStorageSync')
    const vm = useSetup(() => ({
      asyncRef: useStorage(asyncKey, 'a'),
      syncRef: useStorage(syncKey, 'b'),
    }))
    await sleep(20)
    removeSpy.mockClear()
    removeSyncSpy.mockClear()

    uni.clearStorage()
    uni.clearStorageSync()
    await sleep(200)

    expect(removeSpy).not.toHaveBeenCalled()
    expect(removeSyncSpy).not.toHaveBeenCalled()
    vm.unmount()
    removeSpy.mockRestore()
    removeSyncSpy.mockRestore()
  })

  it('外部 removeStorage 不会触发第二次 removeStorage', async () => {
    const key = 'remove-once'
    const removeSpy = vi.spyOn(uni, 'removeStorage')
    const vm = useSetup(() => ({
      ref: useStorage(key, 'a'),
    }))
    await sleep(20)
    removeSpy.mockClear()

    uni.removeStorage({ key })
    await sleep(200)

    expect(removeSpy).toHaveBeenCalledOnce()
    vm.unmount()
    removeSpy.mockRestore()
  })
})
