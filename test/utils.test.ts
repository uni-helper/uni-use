import { describe, expect, it } from 'vitest'
import { pathResolve, retryBind } from '../src/utils'

describe('utils', () => {
  it('pathResolve', () => {
    // target 以 / 开头。直接返回。
    expect(pathResolve('/a/b', '/c/d')).toBe('/a/b')
    // target 不以 / 开头。拼接当前路径。
    expect(pathResolve('a/b', '/c/d/page.html')).toBe('/c/d/a/b')
    // target 为空。返回当前路径。
    expect(pathResolve('', '/c/d/page.html')).toBe('/c/d/page.html')
    // target 含 ..。返回解析后的绝对路径。
    expect(pathResolve('../a/b', '/c/d/page.html')).toBe('/c/a/b')
  })
})

describe('retryBind', () => {
  it('失败时按次数重试，用完后返回 false', async () => {
    let attempts = 0
    const bound = await retryBind(() => {
      attempts += 1
      return false
    }, { retry: 2, interval: 0 })

    expect(bound).toBe(false)
    expect(attempts).toBe(2)
  })

  it('成功后立即返回 true', async () => {
    let attempts = 0
    const bound = await retryBind(() => {
      attempts += 1
      return true
    }, { retry: 2, interval: 0 })

    expect(bound).toBe(true)
    expect(attempts).toBe(1)
  })
})
