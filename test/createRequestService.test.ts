import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRequestService, RequestCanceledError } from '../src'

describe('createRequestService', () => {
  afterEach(() => vi.restoreAllMocks())

  it('转发完整响应回调，Promise 只返回 data', async () => {
    let config!: UniApp.RequestOptions
    vi.spyOn(uni, 'request').mockImplementation(((options: UniApp.RequestOptions) => {
      config = options
      return {
        abort: vi.fn(),
      }
    }) as any)
    const success = vi.fn()
    const complete = vi.fn()
    const service = createRequestService<string>({ url: '/用户', success, complete })
    const result = service()
    const response = {
      data: '响应',
      errMsg: 'request:ok',
      statusCode: 200,
      header: {},
      cookies: [],
    }
    config.success?.(response)
    config.complete?.(response)
    await expect(result).resolves.toBe('响应')
    expect(success).toHaveBeenCalledWith(response)
    expect(complete).toHaveBeenCalledWith(response)
  })

  it('失败时保留原始 uni 错误和回调', async () => {
    let config!: UniApp.RequestOptions
    vi.spyOn(uni, 'request').mockImplementation(((options: UniApp.RequestOptions) => {
      config = options
      return {
        abort: vi.fn(),
      }
    }) as any)
    const fail = vi.fn()
    const result = createRequestService({ url: '/失败', fail })()
    const reason = { errMsg: 'request:fail' }
    config.fail?.(reason)
    await expect(result).rejects.toBe(reason)
    expect(fail).toHaveBeenCalledWith(reason)
  })

  it('配置工厂和 uni.request 同步抛错时返回拒绝的 Promise', async () => {
    const reason = new Error('配置错误')
    const service = createRequestService(() => {
      throw reason
    })
    await expect(service()).rejects.toBe(reason)
    vi.spyOn(uni, 'request').mockImplementation(() => {
      throw reason
    })
    await expect(createRequestService({ url: '/错误' })()).rejects.toBe(reason)
  })

  it('没有平台 fail 回调时，abort 也会结束 Promise', async () => {
    const task = {
      abort: vi.fn(),
    }
    vi.spyOn(uni, 'request').mockImplementation((() => task) as any)
    const result = createRequestService({ url: '/取消' })()
    const rejection = expect(result).rejects.toBeInstanceOf(RequestCanceledError)
    result.abort?.()
    await rejection
    expect(result.task).toBe(task)
    expect(task.abort).toHaveBeenCalledOnce()
  })

  it('非 2xx 响应沿用 uni.request 的成功语义', async () => {
    vi.spyOn(uni, 'request').mockImplementation(((options: UniApp.RequestOptions) => {
      options.success?.({
        data: '未找到',
        statusCode: 404,
        header: {},
        cookies: [],
      })
      return {
        abort: vi.fn(),
      }
    }) as any)
    await expect(createRequestService<string>({ url: '/不存在' })()).resolves.toBe('未找到')
  })

  it('用户成功回调抛错时拒绝 Promise', async () => {
    const reason = new Error('回调错误')
    vi.spyOn(uni, 'request').mockImplementation(((options: UniApp.RequestOptions) => {
      options.success?.({
        data: '响应',
        statusCode: 200,
        header: {},
        cookies: [],
      })
      return {
        abort: vi.fn(),
      }
    }) as any)
    const service = createRequestService({
      url: '/用户',
      success: () => {
        throw reason
      },
    })
    await expect(service()).rejects.toBe(reason)
  })
})
