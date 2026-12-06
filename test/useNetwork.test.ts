import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNetwork } from '../src/useNetwork'

describe('useNetwork', () => {
  afterEach(() => {
    for (const name of ['getNetworkType', 'onNetworkStatusChange']) {
      delete (uni as unknown as Record<string, unknown>)[name]
    }
  })

  it('第一次读取前不报告离线', () => {
    // h5 的 uni 桩没有网络接口。按需补上。不触发 success，模拟读取未完成。
    Object.assign(uni, {
      getNetworkType: vi.fn(),
      onNetworkStatusChange: vi.fn(),
    })

    const network = useNetwork()

    expect(network.isOffline.value).toBe(false)
  })
})
