import type { Ref } from 'vue'
import type { MaybeComputedRef } from './types'
import { ref, watch } from 'vue'

export interface VersionedRef<T> {
  data: Ref<T>
  applyRead: (
    read: () => Promise<T>,
    onRead: (value: T) => void,
    onError: (error: unknown) => void,
  ) => Promise<void>
}

/**
 * 创建带读取版本号的 ref。初始化读取完成前，用户可以修改值。旧读取结果不会覆盖新值。
 */
export function createVersionedRef<T>(initialValue: MaybeComputedRef<T>): VersionedRef<T> {
  const data = ref(initialValue) as Ref<T>
  let version = 0
  let applyingRead = false

  watch(data, () => {
    if (!applyingRead) {
      version += 1
    }
  }, { flush: 'sync' })

  async function applyRead(
    read: () => Promise<T>,
    onRead: (value: T) => void,
    onError: (error: unknown) => void,
  ): Promise<void> {
    const readVersion = version
    try {
      const value = await read()
      if (version !== readVersion) {
        return
      }
      applyingRead = true
      try {
        onRead(value)
      }
      finally {
        applyingRead = false
      }
    }
    catch (error) {
      onError(error)
    }
  }

  return { data, applyRead }
}
