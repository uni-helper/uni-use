import { afterEach, describe, expect, it, vi } from 'vitest'
import { useProvider } from '../src/useProvider'

describe('useProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    delete (uni as unknown as Record<string, unknown>).getProvider
  })

  it('平台没有 getProvider 时抛出明确错误', () => {
    delete (uni as unknown as Record<string, unknown>).getProvider

    const getProvider = useProvider()

    expect(() => getProvider()).toThrow('uni.getProvider is not supported')
  })

  it('有 getProvider 时带上默认 service', () => {
    const stub = vi.fn(() => Promise.resolve({ provider: [] }))
    Object.assign(uni, { getProvider: stub })

    const getProvider = useProvider()
    getProvider()

    expect(stub).toHaveBeenCalledWith(expect.objectContaining({ service: 'oauth' }))
  })
})
