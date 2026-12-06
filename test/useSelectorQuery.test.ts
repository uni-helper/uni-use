import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSelectorQuery } from '../src/useSelectorQuery'
import { useSetup } from './index'

describe('useSelectorQuery', () => {
  afterEach(() => {
    delete (uni as unknown as Record<string, unknown>).createSelectorQuery
  })

  it('保留 createSelectorQuery 返回的对象', () => {
    const raw = {
      in: () => raw,
      select: vi.fn(),
      selectAll: vi.fn(),
      exec: vi.fn(),
    }
    // h5 的 uni 桩没有查询接口。按需补上。
    Object.assign(uni, {
      createSelectorQuery: vi.fn(() => raw as unknown as UniApp.SelectorQuery),
    })

    const vm = useSetup(() => useSelectorQuery())

    expect(vm.query).toBe(raw)
  })
})
