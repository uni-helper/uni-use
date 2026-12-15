import type { Ref } from 'vue'
import type { ConfigurableEventFilter, ConfigurableFlush, MaybeComputedRef } from '../types'
import { createVersionedRef } from '../createVersionedRef'
import { useInterceptor } from '../useInterceptor'
import { watchWithFilter } from '../utils'

function getClipboardData(showToast = true): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    uni.getClipboardData({
      showToast,
      success: ({ data }) => resolve(data),
      fail: error => reject(error),
      complete: () => {
        if (!showToast) {
          uni.hideToast()
        }
      },
    })
    if (!showToast) {
      uni.hideToast()
    }
  })
}

function setClipboardData(data: string, showToast = true): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    uni.setClipboardData({
      data,
      showToast,
      success: ({ data }) => resolve(data),
      fail: error => reject(error),
      complete: () => {
        if (!showToast) {
          uni.hideToast()
        }
      },
    })
    if (!showToast) {
      uni.hideToast()
    }
  })
}

export interface UseClipboardDataOptions extends ConfigurableEventFilter, ConfigurableFlush {
  /**
   * 操作剪切板后显示 toast
   *
   * @default true
   */
  showToast?: boolean
  /**
   * 监听 setClipboardData 引起的剪切板变化
   *
   * @default true
   */
  listenToClipboardDataChanges?: boolean
  /**
   * 错误回调
   *
   * 默认用 `console.error` 打印。
   */
  onError?: (error: unknown) => void
}

/**
 * 剪切板
 *
 * https://uniapp.dcloud.net.cn/api/system/clipboard.html
 */
export function useClipboardData(
  initialValue: MaybeComputedRef<string>,
  options: UseClipboardDataOptions = {},
): Ref<string> {
  const {
    showToast = true,
    listenToClipboardDataChanges = true,
    onError = error => console.error(error),
    flush = 'pre',
    eventFilter,
  } = options

  const { data, applyRead } = createVersionedRef<string>(initialValue)

  /** 最近一次从剪切板读到的值。写回时跳过它，避免进页面就覆盖剪切板。 */
  let lastRead: string | undefined

  async function read(): Promise<void> {
    await applyRead(
      () => getClipboardData(showToast),
      (value) => {
        lastRead = value
        data.value = value
      },
      onError,
    )
  }

  read()

  if (listenToClipboardDataChanges) {
    useInterceptor('setClipboardData', {
      complete: () => setTimeout(read, 0),
    })
  }

  watchWithFilter(
    data,
    async () => {
      if (data.value === lastRead) {
        return
      }
      try {
        await setClipboardData(data.value, showToast)
      }
      catch (error) {
        onError(error)
      }
    },
    { flush, eventFilter },
  )

  return data
}
