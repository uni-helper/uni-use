import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { usePreferredDark } from '../src/usePreferredDark'

// uni-app-x 新增的字段未进入 @dcloudio/types。测试里按需补上。
const asDeviceInfo = (value: object) => value as unknown as UniNamespace.GetDeviceInfoResult
const asAppBaseInfo = (value: object) => value as unknown as UniNamespace.GetAppBaseInfoResult

describe('usePreferredDark', () => {
  // h5 的 uni 桩没有主题事件。按需补上。
  beforeEach(() => {
    Object.assign(uni, {
      onThemeChange: vi.fn(),
      offThemeChange: vi.fn(),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    for (const name of [
      'onOsThemeChange',
      'offOsThemeChange',
      'onHostThemeChange',
      'offHostThemeChange',
      'onThemeChange',
      'offThemeChange',
    ]) {
      delete (uni as unknown as Record<string, unknown>)[name]
    }
  })

  it('uni-app-x 的 App 端用 osTheme 初始化', () => {
    vi.spyOn(uni, 'getDeviceInfo').mockReturnValue(asDeviceInfo({ osTheme: 'dark' }))

    const scope = effectScope()
    const prefersDark = scope.run(() => usePreferredDark())!
    scope.stop()

    expect(prefersDark.value).toBe(true)
  })

  it('uni-app-x 的 App 端监听 onOsThemeChange，并按返回的 id 注销', () => {
    vi.spyOn(uni, 'getDeviceInfo').mockReturnValue(asDeviceInfo({}))
    vi.spyOn(uni, 'getAppBaseInfo').mockReturnValue(asAppBaseInfo({ hostTheme: 'light' }))
    const off = vi.fn()
    Object.assign(uni, {
      onOsThemeChange: vi.fn((callback: (result: { osTheme: string }) => void) => {
        callback({ osTheme: 'dark' })
        return 7
      }),
      offOsThemeChange: off,
    })

    const scope = effectScope()
    const prefersDark = scope.run(() => usePreferredDark())!
    scope.stop()

    expect(prefersDark.value).toBe(true)
    expect(off).toHaveBeenCalledWith(7)
  })

  it('osTheme 为空字符串时继续读 hostTheme', () => {
    vi.spyOn(uni, 'getDeviceInfo').mockReturnValue(asDeviceInfo({ osTheme: '' }))
    vi.spyOn(uni, 'getAppBaseInfo').mockReturnValue(asAppBaseInfo({ hostTheme: 'dark' }))
    Object.assign(uni, {
      onHostThemeChange: vi.fn(() => 8),
      offHostThemeChange: vi.fn(),
    })

    const scope = effectScope()
    const prefersDark = scope.run(() => usePreferredDark())!
    scope.stop()

    expect(prefersDark.value).toBe(true)
  })

  it('缺少 offThemeChange 时停止作用域不抛错', () => {
    vi.spyOn(uni, 'getDeviceInfo').mockReturnValue(asDeviceInfo({}))
    vi.spyOn(uni, 'getAppBaseInfo').mockReturnValue(asAppBaseInfo({ hostTheme: '' }))
    delete (uni as unknown as Record<string, unknown>).offThemeChange

    const scope = effectScope()
    scope.run(() => usePreferredDark())

    expect(() => scope.stop()).not.toThrow()
  })

  it('uni-app-x 的 Web 和小程序用 hostTheme 初始化', () => {
    vi.spyOn(uni, 'getDeviceInfo').mockReturnValue(asDeviceInfo({}))
    vi.spyOn(uni, 'getAppBaseInfo').mockReturnValue(asAppBaseInfo({ hostTheme: 'dark' }))
    const off = vi.fn()
    Object.assign(uni, {
      onHostThemeChange: vi.fn(() => 8),
      offHostThemeChange: off,
    })

    const scope = effectScope()
    const prefersDark = scope.run(() => usePreferredDark())!
    scope.stop()

    expect(prefersDark.value).toBe(true)
    expect(off).toHaveBeenCalledWith(8)
  })
})
