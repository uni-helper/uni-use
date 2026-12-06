import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, ref } from 'vue'
import { tryOnLoad } from '../tryOnLoad'
import { unrefValue } from '../utils'

/** useQuery 的返回值。 */
export interface UseQueryReturn {
  /** 页面参数。键值对形式。 */
  query: Ref<Record<string, any>>
  /** 指定 key 时的参数值。 */
  value: ComputedRef<any>
}

export interface UseQueryOptions {
  /**
   * 解析 JSON 字符串
   * @default true
   */
  parseJson?: boolean
}

/**
 * 尝试解析 JSON 字符串
 *
 * 解析成功时返回解析结果。失败时返回原始值。
 *
 * @param value 要解析的值
 * @returns 解析结果或原始值
 */
export function tryParseJson(value: any): any {
  if (typeof value !== 'string') {
    return value
  }

  // 去掉首尾空白
  const trimmed = value.trim()

  if (!trimmed) {
    return value
  }

  const isJsonLike = (s: string): boolean =>
    (s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))

  // 只在形如对象或数组时解析。避免把 '123'、'true' 等字符串转成其他类型。
  if (isJsonLike(trimmed)) {
    try {
      return JSON.parse(trimmed)
    }
    catch {
      /* ignore */
    }
  }

  // 先做 URL 解码，把 + 视为空格。然后再解析。
  try {
    const decoded = decodeURIComponent(trimmed.replace(/\+/g, '%20')).trim()
    if (isJsonLike(decoded)) {
      return JSON.parse(decoded)
    }
  }
  catch {
    /* ignore */
  }

  // 没有命中时返回原始值
  return value
}

/**
 * 处理查询参数，包括 JSON 解析
 *
 * @param params 原始参数
 * @param options 配置项
 * @returns 处理后的参数
 */
function processParams(params: Record<string, any>, options: UseQueryOptions): Record<string, any> {
  const { parseJson = true } = options

  if (!parseJson) {
    return params
  }

  const processed: Record<string, any> = {}

  for (const [key, value] of Object.entries(params)) {
    processed[key] = tryParseJson(value)
  }

  return processed
}

/**
 * 获取页面参数
 *
 * 页面 onLoad 时写入参数。解析规则见 tryParseJson。
 *
 * @param key 参数键名。传入后 value 返回该键的值
 * @param options 配置项
 * @returns query 和 value
 */
export function useQuery(key?: MaybeRefOrGetter<string>, options: UseQueryOptions = {}): UseQueryReturn {
  const query = ref<Record<string, any>>({})

  tryOnLoad((q) => {
    const rawParams = q || {}
    query.value = processParams(rawParams, options)
  })

  const value = computed(() => {
    if (key == null) {
      return null
    }
    const keyValue = unrefValue(key)
    return keyValue != null
      ? query.value[keyValue]
      : null
  })

  return { query, value }
}
