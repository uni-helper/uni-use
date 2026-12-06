import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { usePreferredLanguage } from '../src/usePreferredLanguage'

// uni-app-x 新增的字段未进入 @dcloudio/types。测试里按需补上。
const asDeviceInfo = (value: object) => value as unknown as UniNamespace.GetDeviceInfoResult

describe('usePreferredLanguage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    for (const name of ['getLocale', 'onLocaleChange']) {
      delete (uni as unknown as Record<string, unknown>)[name]
    }
  })

  it('uni-app-x 的 App 端用 osLanguage，且不订阅 onLocaleChange', () => {
    vi.spyOn(uni, 'getDeviceInfo').mockReturnValue(asDeviceInfo({ osLanguage: 'en' }))
    const onLocaleChange = vi.fn()
    Object.assign(uni, { onLocaleChange })

    const scope = effectScope()
    const locale = scope.run(() => usePreferredLanguage())!
    scope.stop()

    expect(locale.value).toBe('en')
    expect(onLocaleChange).not.toHaveBeenCalled()
  })

  it('没有 osLanguage 时用 getLocale 并订阅变化', () => {
    vi.spyOn(uni, 'getDeviceInfo').mockReturnValue(asDeviceInfo({}))
    const getLocale = vi.fn(() => 'zh-Hans')
    const onLocaleChange = vi.fn()
    Object.assign(uni, { getLocale, onLocaleChange })

    const scope = effectScope()
    const locale = scope.run(() => usePreferredLanguage())!

    expect(getLocale).toHaveBeenCalledOnce()
    expect(onLocaleChange).toHaveBeenCalledOnce()
    expect(locale.value).toBe('zh-Hans')

    const callback = onLocaleChange.mock.calls[0][0] as (result: { locale: string }) => void
    callback({ locale: 'en' })
    expect(locale.value).toBe('en')

    scope.stop()
  })
})
