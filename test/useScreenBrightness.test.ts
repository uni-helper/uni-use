import type { Mock } from 'vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useScreenBrightness } from '../src/useScreenBrightness'
import { sleep } from '../src/utils'

function stubBrightness(options: { delay?: number, initial?: number } = {}) {
  const { delay = 0, initial = 0.5 } = options
  const getScreenBrightness = vi.fn((apiOptions: { success?: (res: { value: number }) => void }) => {
    setTimeout(() => apiOptions.success?.({ value: initial }), delay)
  })
  const setScreenBrightness = vi.fn((apiOptions: { value: number, success?: () => void }) => {
    apiOptions.success?.()
  })
  Object.assign(uni, { getScreenBrightness, setScreenBrightness })
  return { getScreenBrightness, setScreenBrightness }
}

describe('useScreenBrightness', () => {
  afterEach(() => {
    delete (uni as unknown as Record<string, Mock | undefined>).getScreenBrightness
    delete (uni as unknown as Record<string, Mock | undefined>).setScreenBrightness
  })

  it('初始化读取系统亮度，不写回系统', async () => {
    const { setScreenBrightness } = stubBrightness({ initial: 0.3 })

    const brightness = useScreenBrightness(0.8, { listenToScreenBrightnessChanges: false })
    await sleep(10)
    await nextTick()

    expect(brightness.value).toBe(0.3)
    expect(setScreenBrightness).not.toHaveBeenCalled()
  })

  it('读取亮度失败时调用 onError', async () => {
    const error = { errMsg: 'getScreenBrightness:fail' }
    Object.assign(uni, {
      getScreenBrightness: vi.fn((options: { fail?: (res: { errMsg: string }) => void }) => {
        options.fail?.(error)
      }),
      setScreenBrightness: vi.fn(),
    })
    const onError = vi.fn()

    useScreenBrightness(0.5, { listenToScreenBrightnessChanges: false, onError })
    await sleep(0)

    expect(onError).toHaveBeenCalledWith(error)
  })

  it('初始化读取完成前写入的值不会被覆盖', async () => {
    const { setScreenBrightness } = stubBrightness({ delay: 10, initial: 0.1 })

    const brightness = useScreenBrightness(0.8, { listenToScreenBrightnessChanges: false })
    brightness.value = 0.6
    await sleep(30)
    await nextTick()

    expect(brightness.value).toBe(0.6)
    expect(setScreenBrightness).toHaveBeenCalledWith(expect.objectContaining({ value: 0.6 }))
  })
})
