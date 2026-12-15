import type { Ref } from 'vue'
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useRequest } from '../src/useRequest'

function createMockRequestTask() {
  return {
    abort: vi.fn(),
    onHeadersReceived: vi.fn(),
    offHeadersReceived: vi.fn(),
  }
}

interface CapturedRequestCall {
  success: (raw: UniApp.RequestSuccessCallbackResult) => void
}

function createSuccessResult(data: UniApp.RequestSuccessCallbackResult['data']): UniApp.RequestSuccessCallbackResult {
  return {
    data,
    statusCode: 200,
    header: {},
    cookies: [],
  }
}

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

  it('响应式 URL 变成空字符串时按无效 URL 拒绝', async () => {
    const task = createMockRequestTask()
    const spy = vi.spyOn(uni, 'request').mockImplementation((() => task) as unknown as typeof uni.request)
    const url = ref('/api/a')
    const req = useRequest(url, {}, { immediate: false })

    url.value = ''
    await expect(req.execute()).rejects.toEqual({
      errMsg: 'Invalid URL provided for uni.request.',
    })
    expect(spy).not.toHaveBeenCalled()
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

  it('默认中止上一个请求', () => {
    const tasks = [
      createMockRequestTask(),
      createMockRequestTask(),
    ]
    const spy = vi.spyOn(uni, 'request')
    let index = 0
    spy.mockImplementation((() => {
      const task = tasks[index]
      index += 1
      return task
    }) as unknown as typeof uni.request)

    const req = useRequest('/api/a', {}, { immediate: false })
    const execute = req.execute as () => Promise<unknown>

    execute()
    execute()

    expect(tasks[0].abort).toHaveBeenCalled()
    expect(tasks[1].abort).not.toHaveBeenCalled()
  })

  it('abortPrevious 为 false 时不中止旧请求，且忽略旧响应', async () => {
    const tasks = [
      createMockRequestTask(),
      createMockRequestTask(),
    ]
    const calls: CapturedRequestCall[] = []
    const spy = vi.spyOn(uni, 'request')
    let index = 0
    spy.mockImplementation(((options: CapturedRequestCall) => {
      calls.push(options)
      const task = tasks[index]
      index += 1
      return task
    }) as unknown as typeof uni.request)

    const req = useRequest('/api/a', {}, { immediate: false, abortPrevious: false })
    const execute = req.execute as () => Promise<unknown>

    const first = execute()
    const second = execute()

    expect(tasks[0].abort).not.toHaveBeenCalled()

    calls[1].success(createSuccessResult('new'))
    calls[0].success(createSuccessResult('old'))

    await Promise.all([first, second])
    expect(req.data.value).toBe('new')
    expect(req.isFinished.value).toBe(true)
  })

  it('无效 URL 会中止旧请求并忽略它的回调', async () => {
    const task = createMockRequestTask()
    const calls: CapturedRequestCall[] = []
    const spy = vi.spyOn(uni, 'request')
    spy.mockImplementation(((options: CapturedRequestCall) => {
      calls.push(options)
      return task
    }) as unknown as typeof uni.request)

    const req = useRequest(undefined, { immediate: false })
    const execute = req.execute as (url?: string) => Promise<unknown>

    execute('/api/a')
    await expect(execute()).rejects.toEqual({
      errMsg: 'Invalid URL provided for uni.request.',
    })

    expect(task.abort).toHaveBeenCalled()
    expect(req.isLoading.value).toBe(false)
    expect(req.isFinished.value).toBe(true)
    expect(req.isAborted.value).toBe(false)

    calls[0].success(createSuccessResult('old'))
    expect(req.data.value).toBeUndefined()
  })
})

describe('useRequest 类型', () => {
  it('initialData 决定 data 是否包含 undefined', () => {
    const withInitial = useRequest<number>('/api/test', {}, { immediate: false, initialData: 1 })
    expectTypeOf(withInitial.data).toEqualTypeOf<Ref<number>>()

    const withoutInitial = useRequest<number>('/api/test', {}, { immediate: false })
    expectTypeOf(withoutInitial.data).toEqualTypeOf<Ref<number | undefined>>()
  })
})
