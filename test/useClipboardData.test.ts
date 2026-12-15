import type { Mock } from 'vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useClipboardData } from '../src/useClipboardData'
import { sleep } from '../src/utils'

/** h5 的 uni 桩没有剪切板方法。按需补上。 */
function stubClipboard(value: string) {
  const getClipboardData = vi.fn((options: any) => {
    options.success?.({ data: value })
  })
  const setClipboardData = vi.fn((options: any) => {
    options.success?.({ data: options.data })
  })
  Object.assign(uni, { getClipboardData, setClipboardData })
  return { getClipboardData, setClipboardData }
}

/** 等 read() 里的 await 走完 */
const tick = () => new Promise(resolve => setTimeout(resolve, 0))

describe('useClipboardData', () => {
  afterEach(() => {
    delete (uni as unknown as Record<string, Mock | undefined>).getClipboardData
    delete (uni as unknown as Record<string, Mock | undefined>).setClipboardData
  })

  it('挂载时只读取，不把读到的内容写回去', async () => {
    const { getClipboardData, setClipboardData } = stubClipboard('from-clipboard')

    // 关掉监听。避免 useInterceptor 的全局包装影响断言。
    const data = useClipboardData('', { listenToClipboardDataChanges: false })
    await tick()
    await nextTick()

    expect(getClipboardData).toHaveBeenCalledOnce()
    expect(data.value).toBe('from-clipboard')
    expect(setClipboardData).not.toHaveBeenCalled()
  })

  it('主动赋值才写回，并把 showToast 传下去', async () => {
    const { setClipboardData } = stubClipboard('old')

    const data = useClipboardData('', {
      listenToClipboardDataChanges: false,
      showToast: false,
    })
    await tick()

    data.value = 'new'
    await nextTick()

    expect(setClipboardData).toHaveBeenCalledWith(expect.objectContaining({
      data: 'new',
      showToast: false,
    }))
  })

  it('读取剪切板失败时调用 onError', async () => {
    const error = { errMsg: 'getClipboardData:fail' }
    Object.assign(uni, {
      getClipboardData: vi.fn((options: { fail?: (res: { errMsg: string }) => void }) => {
        options.fail?.(error)
      }),
      setClipboardData: vi.fn(),
    })
    const onError = vi.fn()

    useClipboardData('', { listenToClipboardDataChanges: false, onError })
    await tick()

    expect(onError).toHaveBeenCalledWith(error)
  })

  it('初始化读取完成前写入的新值不会被覆盖', async () => {
    const getClipboardData = vi.fn((options: { success?: (res: { data: string }) => void }) => {
      setTimeout(() => options.success?.({ data: 'old' }), 10)
    })
    const setClipboardData = vi.fn((options: { data: string, success?: (res: { data: string }) => void }) => {
      options.success?.({ data: options.data })
    })
    Object.assign(uni, { getClipboardData, setClipboardData })

    const data = useClipboardData('', { listenToClipboardDataChanges: false })
    data.value = 'new'
    await sleep(30)
    await nextTick()

    expect(data.value).toBe('new')
    expect(setClipboardData).toHaveBeenCalledWith(expect.objectContaining({ data: 'new' }))
  })
})
