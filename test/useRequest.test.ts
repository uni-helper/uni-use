import type { EffectScope } from 'vue'
import type { UseRequestService, UseRequestServiceOptions } from '../src/useRequest'
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { createRequestService } from '../src/createRequestService'
import { clearCache, RequestCanceledError, useRequest } from '../src/useRequest'
import { useSetup } from './mount'

const pageHooks = vi.hoisted(() => ({ show: [] as (() => void)[], hide: [] as (() => void)[] }))
vi.mock('@dcloudio/uni-app', async (importOriginal) => {
  const original = await importOriginal<typeof import('@dcloudio/uni-app')>()
  return {
    ...original,
    onShow: (callback: () => void) => pageHooks.show.push(callback),
    onHide: (callback: () => void) => pageHooks.hide.push(callback),
  }
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flushPromises(): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve()
  }
}

describe('useRequest service 模式', () => {
  const scopes: EffectScope[] = []
  let appShow: () => void
  let appHide: () => void
  let originalUni: typeof uni

  function withinScope<T>(setup: () => T): T {
    const scope = effectScope()
    scopes.push(scope)
    return scope.run(setup)!
  }

  function scoped<T, P extends unknown[]>(
    service: UseRequestService<T, P>,
    options: UseRequestServiceOptions<T, P> = {},
  ) {
    return withinScope(() => useRequest(service, options))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    pageHooks.show.length = 0
    pageHooks.hide.length = 0
    originalUni = uni
    vi.stubGlobal('uni', {
      ...uni,
      onAppShow: vi.fn((callback: () => void) => {
        appShow = callback
      }),
      onAppHide: vi.fn((callback: () => void) => {
        appHide = callback
      }),
      offAppShow: vi.fn(),
      offAppHide: vi.fn(),
    })
  })

  afterEach(() => {
    scopes.splice(0).forEach(scope => scope.stop())
    clearCache()
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.stubGlobal('uni', originalUni)
  })

  it('自动执行默认参数，按顺序调用生命周期', async () => {
    const calls: string[] = []
    const service = vi.fn(async (id: number) => `用户${id}`)
    const req = scoped(service, {
      defaultParams: [1],
      onBefore: args => calls.push(`before:${args[0]}`),
      onSuccess: (value, args) => calls.push(`success:${value}:${args[0]}`),
      onFinally: args => calls.push(`finally:${args[0]}`),
    })
    expect(req.loading.value).toBe(true)
    expect(req.params.value).toEqual([1])
    await flushPromises()
    expect(req.loading.value).toBe(false)
    expect(req.data.value).toBe('用户1')
    expect(calls).toEqual(['before:1', 'success:用户1:1', 'finally:1'])
    expectTypeOf(req.runAsync).toEqualTypeOf<(id: number) => Promise<string>>()
  })

  it('手动执行、刷新和 mutate 使用正确参数', async () => {
    const service = vi.fn(async (id: number, label: string) => `${label}${id}`)
    const req = scoped(service, { manual: true })
    expect(service).not.toHaveBeenCalled()
    await expect(req.runAsync(2, '用户')).resolves.toBe('用户2')
    await expect(req.refreshAsync()).resolves.toBe('用户2')
    expect(service).toHaveBeenLastCalledWith(2, '用户')
    req.mutate(old => `${old}!`)
    expect(req.data.value).toBe('用户2!')
    req.refresh()
    await flushPromises()
    expect(req.data.value).toBe('用户2')
  })

  it('run 吞掉异常，runAsync 拒绝，并记录失败状态', async () => {
    const reason = { errMsg: '断网' }
    const onError = vi.fn()
    const onFinally = vi.fn()
    const req = scoped(async () => {
      throw reason
    }, { manual: true, onError, onFinally })
    await expect(req.runAsync()).rejects.toBe(reason)
    expect(req.error.value).toBe(reason)
    expect(onError).toHaveBeenCalledWith(reason, [])
    expect(onFinally).toHaveBeenCalledWith([], undefined, reason)
    req.run()
    await flushPromises()
    expect(onError).toHaveBeenCalledTimes(2)
    expect(req.loading.value).toBe(false)
  })

  it('处理同步 service 和 onBefore 异常，不让 loading 挂起', async () => {
    const reason = new Error('同步异常')
    const service = vi.fn((): Promise<string> => {
      throw reason
    })
    const req = scoped(service, { manual: true })
    await expect(req.runAsync()).rejects.toBe(reason)
    expect(req.loading.value).toBe(false)
    const before = scoped(service, {
      manual: true,
      onBefore: () => {
        throw reason
      },
    })
    await expect(before.runAsync()).rejects.toBe(reason)
    expect(service).toHaveBeenCalledOnce()
    expect(before.loading.value).toBe(false)
  })

  it('取消立即拒绝等待，迟到的成功和失败均不改状态', async () => {
    const first = deferred<string>()
    const onSuccess = vi.fn()
    const onError = vi.fn()
    const req = scoped(() => first.promise, { manual: true, onSuccess, onError })
    const result = expect(req.runAsync()).rejects.toBeInstanceOf(RequestCanceledError)
    req.cancel()
    await result
    first.resolve('迟到')
    await flushPromises()
    expect(req.data.value).toBeUndefined()
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
    expect(req.loading.value).toBe(false)
  })

  it('重复执行只保留最后一次结果，每次 runAsync 独立等待', async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const service = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const req = scoped(service, { manual: true })
    const old = expect(req.runAsync()).rejects.toBeInstanceOf(RequestCanceledError)
    const current = req.runAsync()
    second.resolve('新结果')
    await expect(current).resolves.toBe('新结果')
    first.reject(new Error('旧错误'))
    await old
    await flushPromises()
    expect(req.error.value).toBeUndefined()
    expect(req.data.value).toBe('新结果')
  })

  it('ready 阻止手动请求，变为 true 后自动执行', async () => {
    const ready = ref(false)
    const service = vi.fn(async (id: number) => id)
    const req = scoped(service, {
      ready,
      defaultParams: [3],
    })
    await expect(req.runAsync(1)).rejects.toBeInstanceOf(RequestCanceledError)
    expect(service).not.toHaveBeenCalled()
    ready.value = true
    await nextTick()
    await flushPromises()
    expect(service).toHaveBeenCalledExactlyOnceWith(3)
    expect(req.data.value).toBe(3)
  })

  it('ready 变为 false 会取消活动请求和轮询', async () => {
    const ready = ref(true)
    const pending = deferred<string>()
    const req = scoped(() => pending.promise, { manual: true, ready, pollingInterval: 100 })
    const result = expect(req.runAsync()).rejects.toBeInstanceOf(RequestCanceledError)
    ready.value = false
    await nextTick()
    await result
    pending.resolve('忽略')
    await vi.advanceTimersByTimeAsync(1000)
    expect(req.data.value).toBeUndefined()
  })

  it('依赖变化刷新，manual 模式忽略依赖', async () => {
    const id = ref(1)
    const service = vi.fn(async () => id.value)
    const req = scoped(service, {
      refreshDeps: [id],
    })
    await flushPromises()
    id.value = 2
    await nextTick()
    await flushPromises()
    expect(req.data.value).toBe(2)
    expect(service).toHaveBeenCalledTimes(2)
    const manual = vi.fn(async () => id.value)
    scoped(manual, {
      manual: true,
      refreshDeps: [id],
    })
    id.value = 3
    await nextTick()
    expect(manual).not.toHaveBeenCalled()
  })

  it('ready 和依赖同时变化只发一次请求', async () => {
    const id = ref(1)
    const ready = ref(false)
    const service = vi.fn(async () => id.value)
    scoped(service, {
      ready,
      refreshDeps: [id],
    })
    ready.value = true
    id.value = 2
    await nextTick()
    await flushPromises()
    expect(service).toHaveBeenCalledOnce()
  })

  it('自动收集 service 同步读取的响应式依赖', async () => {
    const id = ref(1)
    const service = vi.fn(async () => id.value)
    const req = scoped(service, { refreshDeps: true })
    await flushPromises()
    id.value = 2
    await nextTick()
    await flushPromises()
    expect(service).toHaveBeenCalledTimes(2)
    expect(req.data.value).toBe(2)
  })

  it('refreshDepsAction 替代依赖刷新，初始化仍执行 service', async () => {
    const id = ref(1)
    const action = vi.fn()
    const service = vi.fn(async () => id.value)
    scoped(service, {
      refreshDeps: [id],
      refreshDepsAction: action,
    })
    await flushPromises()
    id.value = 2
    await nextTick()
    expect(service).toHaveBeenCalledOnce()
    expect(action).toHaveBeenCalledOnce()
  })

  it('延迟 loading，快速完成不会闪烁', async () => {
    const pending = deferred<string>()
    const req = scoped(() => pending.promise, { loadingDelay: 100 })
    expect(req.loading.value).toBe(false)
    await vi.advanceTimersByTimeAsync(99)
    expect(req.loading.value).toBe(false)
    pending.resolve('完成')
    await flushPromises()
    await vi.advanceTimersByTimeAsync(1)
    expect(req.loading.value).toBe(false)
    const slow = scoped(() => deferred<string>().promise, { loadingDelay: 100 })
    await vi.advanceTimersByTimeAsync(100)
    expect(slow.loading.value).toBe(true)
    slow.cancel()
    expect(slow.loading.value).toBe(false)
  })

  it('初始 ref 和格式化结果保持类型及同步', async () => {
    const initial = ref('初始')
    const req = withinScope(() => useRequest(async () => ({ name: '用户' }), {
      manual: true,
      initialData: initial,
      formatResult: raw => raw.name,
    }))
    expect(req.data.value).toBe('初始')
    await expect(req.runAsync()).resolves.toBe('用户')
    expect(initial.value).toBe('用户')
    expectTypeOf(req.data.value).toEqualTypeOf<string | undefined>()
  })

  it('公开重载推导 service 参数和格式化后的结果类型', () => {
    withinScope(() => {
      const req = useRequest(async (id: number) => ({ id }), { manual: true })
      expectTypeOf(req.runAsync).toEqualTypeOf<(id: number) => Promise<{ id: number }>>()
      const formatted = useRequest(async (id: number) => ({ id }), {
        manual: true,
        formatResult: raw => String(raw.id),
      })
      expectTypeOf(formatted.runAsync).toEqualTypeOf<(id: number) => Promise<string>>()
      // @ts-expect-error 未格式化时，初始数据必须匹配 service 结果。
      useRequest(async () => 1, { manual: true, initialData: '错误类型' })
    })
  })

  it('请求结束后才开始轮询间隔，不重叠请求', async () => {
    const first = deferred<number>()
    const service = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(2)
    const req = scoped(service, { pollingInterval: 100 })
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledOnce()
    first.resolve(1)
    await flushPromises()
    await vi.advanceTimersByTimeAsync(99)
    expect(service).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1)
    expect(service).toHaveBeenCalledTimes(2)
    expect(req.data.value).toBe(2)
    req.cancel()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledTimes(2)
  })

  it('页面隐藏暂停轮询，显示后恢复，取消后不恢复', async () => {
    const service = vi.fn(async () => '结果')
    const req = scoped(service, { pollingInterval: 100, pollingWhenHidden: false })
    await flushPromises()
    appHide()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledOnce()
    appShow()
    await flushPromises()
    expect(service).toHaveBeenCalledTimes(2)
    req.cancel()
    appHide()
    appShow()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledTimes(2)
  })

  it('轮询连续失败达到上限后停止，手动 run 可以重新开始', async () => {
    const service = vi.fn(async () => {
      throw new Error('失败')
    })
    const req = scoped(service, { pollingInterval: 100, pollingErrorRetryCount: 1 })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledTimes(2)
    req.run()
    await flushPromises()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledTimes(4)
  })

  it('轮询间隔支持动态关闭和恢复', async () => {
    const wait = ref(100)
    const service = vi.fn(async () => 1)
    scoped(service, { pollingInterval: wait })
    await flushPromises()
    wait.value = 0
    await nextTick()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledOnce()
    wait.value = 50
    await nextTick()
    await vi.advanceTimersByTimeAsync(50)
    expect(service).toHaveBeenCalledTimes(2)
  })

  it('页面显示刷新受 focusTimespan 限制，并清理监听', async () => {
    const service = vi.fn(async () => 1)
    const req = scoped(service, { manual: true, refreshOnWindowFocus: true, focusTimespan: 100 })
    await req.runAsync()
    appShow()
    await flushPromises()
    appShow()
    await flushPromises()
    expect(service).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(100)
    appShow()
    await flushPromises()
    expect(service).toHaveBeenCalledTimes(3)
    scopes.at(-1)!.stop()
    expect(uni.offAppShow).toHaveBeenCalledWith(appShow)
    expect(uni.offAppHide).toHaveBeenCalledWith(appHide)
  })

  it('页面隐藏后，App 回到前台不会刷新隐藏页面', async () => {
    const service = vi.fn(async () => '结果')
    const vm = useSetup(() => {
      useRequest(service, { pollingInterval: 100, pollingWhenHidden: false, refreshOnWindowFocus: true })
      return {}
    })
    try {
      await flushPromises()
      expect(pageHooks.hide).toHaveLength(1)
      pageHooks.hide[0]()
      appHide()
      appShow()
      await vi.advanceTimersByTimeAsync(500)
      expect(service).toHaveBeenCalledOnce()
      pageHooks.show[0]()
      await flushPromises()
      expect(service).toHaveBeenCalledTimes(2)
    }
    finally {
      vm.unmount()
    }
  })

  it('没有 App 事件 API 时，页面生命周期仍可暂停和恢复', async () => {
    const service = vi.fn(async () => '结果')
    vi.stubGlobal('uni', originalUni)
    const vm = useSetup(() => {
      useRequest(service, { pollingInterval: 100, pollingWhenHidden: false })
      return {}
    })
    try {
      await flushPromises()
      pageHooks.hide[0]()
      await vi.advanceTimersByTimeAsync(500)
      expect(service).toHaveBeenCalledOnce()
      pageHooks.show[0]()
      await flushPromises()
      expect(service).toHaveBeenCalledTimes(2)
    }
    finally {
      vm.unmount()
    }
  })

  it('后台重试更新数据，runAsync 仍返回首次错误', async () => {
    const reason = new Error('失败')
    const service = vi.fn().mockRejectedValueOnce(reason).mockResolvedValue('重试成功')
    const req = scoped(service, { manual: true, retryCount: 2, retryInterval: 100 })
    await expect(req.runAsync()).rejects.toBe(reason)
    await vi.advanceTimersByTimeAsync(100)
    expect(service).toHaveBeenCalledTimes(2)
    expect(req.data.value).toBe('重试成功')
    expect(req.error.value).toBeUndefined()
  })

  it.each([
    {
      hook: 'onError',
      delay: { debounceWait: 100 },
    },
    {
      hook: 'onFinally',
      delay: { debounceWait: 100 },
    },
    {
      hook: 'onError',
      delay: { throttleWait: 100, throttleLeading: false },
    },
    {
      hook: 'onFinally',
      delay: { throttleWait: 100, throttleLeading: false },
    },
  ] as const)('$hook 中排队的新请求会阻止旧请求继续重试：$delay', async ({ hook, delay }) => {
    const service = vi.fn(async (value: string) => {
      if (value === '旧请求') {
        throw new Error('旧请求失败')
      }
      return value
    })
    const req = scoped(service, {
      manual: true,
      retryCount: 1,
      retryInterval: 50,
      ...delay,
      ...(hook === 'onError'
        ? { onError: enqueue }
        : {
            onFinally: (args: [string]) => {
              if (args[0] === '旧请求') {
                enqueue()
              }
            },
          }),
    })

    function enqueue(): void {
      req.run('新请求')
    }

    const first = expect(req.runAsync('旧请求')).rejects.toThrow('旧请求失败')
    await vi.advanceTimersByTimeAsync(100)
    await first
    await vi.advanceTimersByTimeAsync(99)
    expect(service.mock.calls).toEqual([
      ['旧请求'],
    ])
    await vi.advanceTimersByTimeAsync(1)
    expect(service.mock.calls).toEqual([
      ['旧请求'],
      ['新请求'],
    ])
    expect(req.data.value).toBe('新请求')
    expect(req.params.value).toEqual(['新请求'])
    expect(req.error.value).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1000)
    expect(service).toHaveBeenCalledTimes(2)
  })

  it('新请求进入防抖队列时立即清除已经排定的旧重试', async () => {
    const service = vi.fn(async (value: string) => {
      if (value === '旧请求') {
        throw new Error('旧请求失败')
      }
      return value
    })
    const req = scoped(service, {
      manual: true,
      debounceWait: 100,
      retryCount: 1,
      retryInterval: 50,
    })
    const first = expect(req.runAsync('旧请求')).rejects.toThrow('旧请求失败')
    await vi.advanceTimersByTimeAsync(100)
    await first
    await vi.advanceTimersByTimeAsync(25)

    const next = req.runAsync('新请求')
    await vi.advanceTimersByTimeAsync(99)
    expect(service.mock.calls).toEqual([
      ['旧请求'],
    ])
    await vi.advanceTimersByTimeAsync(1)
    await expect(next).resolves.toBe('新请求')
    await vi.advanceTimersByTimeAsync(1000)
    expect(service.mock.calls).toEqual([
      ['旧请求'],
      ['新请求'],
    ])
  })

  it('重试使用指数退避，并在达到上限后停止', async () => {
    const service = vi.fn(async () => {
      throw new Error('失败')
    })
    const req = scoped(service, { manual: true, retryCount: 2 })
    await expect(req.runAsync()).rejects.toThrow('失败')
    await vi.advanceTimersByTimeAsync(1999)
    expect(service).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1)
    expect(service).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(4000)
    expect(service).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(30000)
    expect(service).toHaveBeenCalledTimes(3)
  })

  it('取消和作用域销毁清理重试及延迟请求', async () => {
    const service = vi.fn(async () => {
      throw new Error('失败')
    })
    const req = scoped(service, { manual: true, retryCount: -1, retryInterval: 100 })
    await expect(req.runAsync()).rejects.toThrow('失败')
    req.cancel()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledOnce()
    const delayed = scoped(service, { debounceWait: 100 })
    scopes.at(-1)!.stop()
    await vi.advanceTimersByTimeAsync(500)
    expect(service).toHaveBeenCalledOnce()
    await expect(delayed.runAsync()).rejects.toBeInstanceOf(RequestCanceledError)
  })

  it('防抖合并参数和 Promise，取消会拒绝等待队列', async () => {
    const service = vi.fn(async (value: string) => value)
    const req = scoped(service, { manual: true, debounceWait: 100 })
    const first = req.runAsync('a')
    await vi.advanceTimersByTimeAsync(50)
    const second = req.runAsync('b')
    await vi.advanceTimersByTimeAsync(99)
    expect(service).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await expect(first).resolves.toBe('b')
    await expect(second).resolves.toBe('b')
    expect(service).toHaveBeenCalledExactlyOnceWith('b')
    const canceled = expect(req.runAsync('c')).rejects.toBeInstanceOf(RequestCanceledError)
    req.cancel()
    await canceled
    await vi.advanceTimersByTimeAsync(100)
    expect(service).toHaveBeenCalledOnce()
  })

  it('防抖支持 leading、trailing 和 maxWait', async () => {
    const service = vi.fn(async (value: number) => value)
    const req = scoped(service, {
      manual: true,
      debounceWait: 100,
      debounceMaxWait: 200,
      debounceLeading: true,
    })
    await expect(req.runAsync(1)).resolves.toBe(1)
    req.run(2)
    await vi.advanceTimersByTimeAsync(80)
    req.run(3)
    await vi.advanceTimersByTimeAsync(80)
    req.run(4)
    await vi.advanceTimersByTimeAsync(40)
    expect(service.mock.calls.map(args => args[0])).toEqual([1, 4])
    const leadingOnly = scoped(service, {
      manual: true,
      debounceWait: 100,
      debounceLeading: true,
      debounceTrailing: false,
    })
    await leadingOnly.runAsync(5)
    await expect(leadingOnly.runAsync(6)).resolves.toBe(5)
    await vi.advanceTimersByTimeAsync(100)
    expect(service).toHaveBeenCalledTimes(3)
  })

  it('节流保持最小间隔并使用最后一次参数', async () => {
    const service = vi.fn(async (value: number) => value)
    const req = scoped(service, { manual: true, throttleWait: 100 })
    await req.runAsync(1)
    req.run(2)
    req.run(3)
    await vi.advanceTimersByTimeAsync(100)
    expect(service.mock.calls.map(args => args[0])).toEqual([1, 3])
    req.run(4)
    await vi.advanceTimersByTimeAsync(99)
    expect(service).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(service.mock.calls.map(args => args[0])).toEqual([1, 3, 4])
  })

  it('节流支持关闭 leading 和动态等待时间', async () => {
    const wait = ref(100)
    const service = vi.fn(async (value: number) => value)
    const req = scoped(service, { manual: true, throttleWait: wait, throttleLeading: false })
    req.run(1)
    expect(service).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(100)
    expect(service).toHaveBeenCalledExactlyOnceWith(1)
    await vi.advanceTimersByTimeAsync(100)
    wait.value = 50
    req.run(2)
    await vi.advanceTimersByTimeAsync(50)
    expect(service).toHaveBeenLastCalledWith(2)
  })

  it('动态关闭防抖时，等待中的调用合并到本次执行', async () => {
    const wait = ref(100)
    const service = vi.fn(async (value: string) => value)
    const req = scoped(service, { manual: true, debounceWait: wait })
    const first = req.runAsync('旧参数')
    wait.value = 0
    await expect(req.runAsync('新参数')).resolves.toBe('新参数')
    await expect(first).resolves.toBe('新参数')
    expect(service).toHaveBeenCalledExactlyOnceWith('新参数')
    await vi.advanceTimersByTimeAsync(100)
    expect(service).toHaveBeenCalledOnce()
  })

  it('同 key 共用请求和数据，mutate 同步，fresh 缓存不再请求', async () => {
    const pending = deferred<string>()
    const service = vi.fn(() => pending.promise)
    const options = { manual: true, cacheKey: '共享', staleTime: 1000 }
    const first = scoped(service, options)
    const second = scoped(service, options)
    const a = first.runAsync()
    const b = second.runAsync()
    expect(service).toHaveBeenCalledOnce()
    pending.resolve('缓存')
    await Promise.all([a, b])
    first.mutate('修改')
    expect(second.data.value).toBe('修改')
    await expect(second.refreshAsync()).resolves.toBe('修改')
    expect(service).toHaveBeenCalledOnce()
  })

  it('空字符串 key 也共享请求', async () => {
    const pending = deferred<number>()
    const service = vi.fn(() => pending.promise)
    const first = scoped(service, { manual: true, cacheKey: '' })
    const second = scoped(service, { manual: true, cacheKey: '' })
    const a = first.runAsync()
    const b = second.runAsync()
    pending.resolve(1)
    await Promise.all([a, b])
    expect(service).toHaveBeenCalledOnce()
  })

  it('陈旧缓存立即展示并在后台刷新，恢复上次参数', async () => {
    const next = deferred<string>()
    const service = vi.fn().mockResolvedValueOnce('旧值').mockReturnValue(next.promise)
    const first = scoped(service, { manual: true, cacheKey: 'SWR' })
    await first.runAsync(7)
    const second = scoped(service, { cacheKey: 'SWR' })
    expect(second.data.value).toBe('旧值')
    expect(second.params.value).toEqual([7])
    expect(service).toHaveBeenLastCalledWith(7)
    next.resolve('新值')
    await flushPromises()
    expect(first.data.value).toBe('新值')
    expect(second.data.value).toBe('新值')
  })

  it('动态 key 隔离参数，过期和 clearCache 会重新请求', async () => {
    const service = vi.fn(async (id: number) => id)
    const req = scoped<number, [number]>(service, {
      manual: true,
      cacheKey: ([id] = [0]) => `用户:${id}`,
      cacheTime: 100,
      staleTime: -1,
    })
    await req.runAsync(1)
    await req.runAsync(2)
    await req.runAsync(1)
    expect(service).toHaveBeenCalledTimes(2)
    clearCache('用户:1')
    await req.runAsync(1)
    expect(service).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(100)
    await req.runAsync(1)
    expect(service).toHaveBeenCalledTimes(4)
  })

  it('失败结果不缓存，cacheTime 为零时不保存结果', async () => {
    const service = vi.fn().mockRejectedValueOnce(new Error('失败')).mockResolvedValue('成功')
    const req = scoped(service, {
      manual: true,
      cacheKey: '无缓存',
      cacheTime: 0,
      staleTime: -1,
    })
    await expect(req.runAsync()).rejects.toThrow('失败')
    await req.runAsync()
    await req.runAsync()
    expect(service).toHaveBeenCalledTimes(3)
  })

  it('一个共享请求使用者取消，不影响其他使用者', async () => {
    const pending = deferred<string>()
    const abort = vi.fn()
    const service = vi.fn(() => Object.assign(pending.promise, { abort }))
    const first = scoped(service, { manual: true, cacheKey: '共享取消' })
    const second = scoped(service, { manual: true, cacheKey: '共享取消' })
    const a = expect(first.runAsync()).rejects.toBeInstanceOf(RequestCanceledError)
    const b = second.runAsync()
    first.cancel()
    expect(abort).not.toHaveBeenCalled()
    pending.resolve('结果')
    await a
    await expect(b).resolves.toBe('结果')
    expect(first.data.value).toBeUndefined()
    expect(first.loading.value).toBe(false)
    expect(first.error.value).toBeUndefined()
    expect(second.data.value).toBe('结果')
  })

  it('取消后保留原数据并停止缓存同步，再次执行同 key 时恢复订阅', async () => {
    const pending = deferred<string>()
    const abort = vi.fn()
    const service = vi.fn()
      .mockResolvedValueOnce('原数据')
      .mockReturnValueOnce(Object.assign(pending.promise, { abort }))
    const onSuccess = vi.fn()
    const onError = vi.fn()
    const onFinally = vi.fn()
    const options = { manual: true, cacheKey: '取消后恢复共享', staleTime: -1 }
    const first = scoped(service, {
      ...options,
      onSuccess,
      onError,
      onFinally,
    })
    const second = scoped(service, options)
    await first.runAsync()
    clearCache(options.cacheKey)

    const canceled = expect(first.runAsync()).rejects.toBeInstanceOf(RequestCanceledError)
    const current = second.runAsync()
    first.cancel()
    pending.resolve('新数据')
    await canceled
    await expect(current).resolves.toBe('新数据')
    expect(abort).not.toHaveBeenCalled()
    expect(first.data.value).toBe('原数据')
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
    expect(onFinally).toHaveBeenCalledTimes(1)

    second.mutate('取消后的共享修改')
    expect(first.data.value).toBe('原数据')
    await expect(first.refreshAsync()).resolves.toBe('取消后的共享修改')
    expect(service).toHaveBeenCalledTimes(2)
    second.mutate('恢复后的共享修改')
    expect(first.data.value).toBe('恢复后的共享修改')
  })

  it('请求完成后取消也会停止被动缓存同步', async () => {
    const service = vi.fn(async () => '原数据')
    const options = { manual: true, cacheKey: '完成后取消', staleTime: -1 }
    const first = scoped(service, options)
    const second = scoped(service, options)
    await first.runAsync()
    first.cancel()
    second.mutate('不应接收的修改')
    expect(first.data.value).toBe('原数据')
    await expect(first.runAsync()).resolves.toBe('不应接收的修改')
    second.mutate('重新订阅')
    expect(first.data.value).toBe('重新订阅')
  })

  it('全部使用者取消才中止共享任务，迟到响应不缓存', async () => {
    const pending = deferred<string>()
    const abort = vi.fn()
    const service = vi.fn(() => Object.assign(pending.promise, { abort }))
    const req = scoped(service, { manual: true, cacheKey: '全部取消', staleTime: -1 })
    const result = expect(req.runAsync()).rejects.toBeInstanceOf(RequestCanceledError)
    req.cancel()
    await result
    expect(abort).toHaveBeenCalledOnce()
    pending.resolve('迟到')
    await flushPromises()
    const next = scoped(service, { manual: true, cacheKey: '全部取消', staleTime: -1 })
    expect(next.data.value).toBeUndefined()
  })

  it('销毁后清理缓存订阅，旧实例不再接收 mutate', async () => {
    const service = async () => '初始'
    const first = scoped(service, { manual: true, cacheKey: '清理' })
    await first.runAsync()
    const second = scoped(service, { manual: true, cacheKey: '清理' })
    scopes.at(-1)!.stop()
    first.mutate('改变')
    expect(second.data.value).toBe('初始')
  })

  it('uni.request 适配器转发配置、提取 data，并暴露原始任务', async () => {
    const callbacks: UniApp.RequestOptions[] = []
    const rawTask = {
      abort: vi.fn(),
    }
    vi.spyOn(uni, 'request').mockImplementation(((config: UniApp.RequestOptions) => {
      callbacks.push(config)
      return rawTask
    }) as any)
    const service = createRequestService<{ name: string }, [number]>(id => ({
      url: `/用户/${id}`,
      method: 'POST',
      data: { id },
    }))
    const req = scoped(service, { manual: true })
    const result = req.runAsync(7)
    expect(req.task.value).toBe(rawTask)
    expect(callbacks[0]).toMatchObject({
      url: '/用户/7',
      method: 'POST',
      data: { id: 7 },
    })
    callbacks[0].success?.({
      data: { name: '用户' },
      statusCode: 200,
      header: {},
      cookies: [],
    })
    await expect(result).resolves.toEqual({ name: '用户' })
    const canceled = expect(req.runAsync(8)).rejects.toBeInstanceOf(RequestCanceledError)
    req.cancel()
    await canceled
    expect(rawTask.abort).toHaveBeenCalledOnce()
  })
})

describe('useRequest', () => {
  // 模拟请求任务
  const mockRequestTask = {
    abort: vi.fn(),
    onHeadersReceived: vi.fn(),
    offHeadersReceived: vi.fn(),
  }

  // 每个用例前替换 uni.request
  let requestSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    requestSpy = vi.spyOn(uni, 'request')
    requestSpy.mockImplementation(({ success }: any) => {
      // 默认返回成功响应
      setTimeout(() => {
        success?.({
          data: { message: 'success' },
          statusCode: 200,
          header: {},
          cookies: [],
        })
      }, 10)
      return mockRequestTask as any
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should export the useRequest function', () => {
    expect(typeof useRequest).toBe('function')
  })

  it('should return correct properties', () => {
    const {
      task,
      response,
      data,
      isFinished,
      isLoading,
      isAborted,
      error,
      abort,
      cancel,
      isCanceled,
      execute,
    } = useRequest('/api/test')

    expect(task).toBeDefined()
    expect(response).toBeDefined()
    expect(data).toBeDefined()
    expect(isFinished).toBeDefined()
    expect(isLoading).toBeDefined()
    expect(isAborted).toBeDefined()
    expect(error).toBeDefined()
    expect(typeof abort).toBe('function')
    expect(typeof cancel).toBe('function')
    expect(typeof isCanceled).toBe('object')
    expect(typeof execute).toBe('function')
  })

  it('should automatically send request when url is provided and immediate is true', async () => {
    const req = useRequest('/api/test')

    expect(requestSpy).toHaveBeenCalledOnce()
    expect(req.isLoading.value).toBe(true)

    // 等请求完成
    await req

    expect(req.isFinished.value).toBe(true)
    expect(req.isLoading.value).toBe(false)
    expect(req.data.value).toEqual({ message: 'success' })
  })

  it('should not automatically send request when immediate is false', () => {
    const req = useRequest('/api/test', {}, { immediate: false })

    expect(requestSpy).not.toHaveBeenCalled()
    expect(req.isLoading.value).toBe(false)
  })

  it('should execute request manually when execute is called', async () => {
    const req = useRequest('/api/test', {}, { immediate: false })

    expect(requestSpy).not.toHaveBeenCalled()

    req.execute()

    expect(requestSpy).toHaveBeenCalledOnce()
    expect(req.isLoading.value).toBe(true)

    // 等请求完成
    await req

    expect(req.isFinished.value).toBe(true)
    expect(req.isLoading.value).toBe(false)
    expect(req.data.value).toEqual({ message: 'success' })
  })

  it('should handle request errors correctly', async () => {
    // 模拟失败请求
    requestSpy.mockImplementation(({ fail }: any) => {
      setTimeout(() => {
        fail?.({
          errMsg: 'Network Error',
        })
      }, 10)
      return mockRequestTask as any
    })

    const req = useRequest('/api/test')

    expect(requestSpy).toHaveBeenCalledOnce()
    expect(req.isLoading.value).toBe(true)

    // 等请求完成
    await req.catch(() => {
      // 忽略错误
    })

    expect(req.isFinished.value).toBe(true)
    expect(req.isLoading.value).toBe(false)
    expect(req.error.value).toEqual({ errMsg: 'Network Error' })
  })

  it('should abort request correctly', async () => {
    const req = useRequest('/api/test')

    expect(req.isLoading.value).toBe(true)

    req.abort()

    expect(mockRequestTask.abort).toHaveBeenCalled()
    expect(req.isAborted.value).toBe(true)
    expect(req.isLoading.value).toBe(false)
  })

  it('should work with reactive url', async () => {
    const url = ref('/api/test1')
    const req = useRequest(url, {}, { immediate: false })

    await req.execute()

    expect(requestSpy).toHaveBeenCalledWith(expect.objectContaining({
      url: '/api/test1',
    }))

    url.value = '/api/test2'
    await nextTick()

    await req.execute()

    expect(requestSpy).toHaveBeenCalledWith(expect.objectContaining({
      url: '/api/test2',
    }))
  })

  it('should reset data when resetOnExecute is true', async () => {
    const initialData = { message: 'initial' }
    const req = useRequest('/api/test', {}, {
      immediate: false,
      initialData,
      resetOnExecute: true,
    })

    req.data.value = { message: 'modified' }
    expect(req.data.value).toEqual({ message: 'modified' })

    // 模拟失败请求
    requestSpy.mockImplementation(({ fail }: any) => {
      setTimeout(() => {
        fail?.({
          errMsg: 'Network Error',
        })
      }, 10)
      return mockRequestTask as any
    })

    await req.execute().catch(() => {})

    // 数据重置为初始值
    expect(req.data.value).toEqual(initialData)
  })

  it('should call onSuccess callback on successful request', async () => {
    const onSuccess = vi.fn()

    // 等请求完成
    await useRequest('/api/test', {}, { onSuccess })

    expect(onSuccess).toHaveBeenCalledWith({ message: 'success' })
  })

  it('should call onError callback on failed request', async () => {
    // 模拟失败请求
    requestSpy.mockImplementation(({ fail }: any) => {
      setTimeout(() => {
        fail?.({
          errMsg: 'Network Error',
        })
      }, 10)
      return mockRequestTask as any
    })

    const onError = vi.fn()
    await useRequest('/api/test', {}, { onError }).catch(() => {})

    expect(onError).toHaveBeenCalledWith({ errMsg: 'Network Error' })
  })

  it('should call onFinish callback when request finishes', async () => {
    const onFinish = vi.fn()

    // 等请求完成
    await useRequest('/api/test', {}, { onFinish })

    expect(onFinish).toHaveBeenCalled()
  })

  it('重复 execute 会等新的请求结束，不返回上一次的结果', async () => {
    let count = 0
    requestSpy.mockImplementation(({ success }: any) => {
      count += 1
      const current = count
      setTimeout(() => {
        success?.({
          data: { message: `success-${current}` },
          statusCode: 200,
          header: {},
          cookies: [],
        })
      }, 10)
      return mockRequestTask as any
    })

    const req = useRequest('/api/test')
    await req

    await req.execute()

    expect(req.data.value).toEqual({ message: 'success-2' })
  })
})

describe('useRequest 状态机', () => {
  it('没有 URL 时 execute 返回的 thenable 以错误拒绝', async () => {
    const req = useRequest()

    // 没有 URL 时 execute 不需要参数。类型签名按有 URL 的情况声明。
    const execute = req.execute as () => Promise<unknown>

    await expect(execute()).rejects.toEqual({
      errMsg: 'Invalid URL provided for uni.request.',
    })
  })

  it('abort 之后 await 不会挂起', { timeout: 1000 }, async () => {
    const task = {
      abort: vi.fn(),
    }
    vi.spyOn(uni, 'request').mockImplementation((() => task) as any)

    const req = useRequest('/api/abort')

    req.abort()

    await expect(Promise.resolve(req)).resolves.toBeDefined()
  })

  it('旧请求的迟到响应不覆盖新请求', async () => {
    const calls: any[] = []
    const task = {
      abort: vi.fn(),
    }
    vi.spyOn(uni, 'request').mockImplementation(((options: any) => {
      calls.push(options)
      return task
    }) as any)

    const req = useRequest('/api/a', {}, { immediate: false })

    req.execute()
    req.execute()

    const response = { statusCode: 200, header: {}, cookies: [] }
    calls[1].success({ ...response, data: 'new' })
    calls[0].success({ ...response, data: 'old' })

    expect(req.data.value).toBe('new')
  })
})
