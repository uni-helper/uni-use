import type { RequestPromise } from '@uni-helper/uni-use'
import type { Ref } from 'vue'
import { RequestCanceledError } from '@uni-helper/uni-use'
import { onScopeDispose, ref } from 'vue'

export const scenarios = [
  {
    id: 'basic',
    number: '01',
    title: '基础与生命周期',
    caption: '自动执行、手动执行、刷新、修改数据',
    group: '请求控制',
  },
  {
    id: 'ready',
    number: '02',
    title: 'Ready 与依赖刷新',
    caption: '执行门槛、显式依赖、自动依赖、自定义刷新',
    group: '请求控制',
  },
  {
    id: 'race',
    number: '03',
    title: '取消与竞态',
    caption: '独立 Promise、底层中止、迟到结果隔离',
    group: '请求控制',
  },
  {
    id: 'format',
    number: '04',
    title: 'Loading 与格式化',
    caption: '快慢请求、初始 ref、浅层与深层响应',
    group: '数据处理',
  },
  {
    id: 'polling',
    number: '05',
    title: '轮询',
    caption: '动态间隔、启停、隐藏暂停、错误上限',
    group: '自动请求',
  },
  {
    id: 'focus',
    number: '06',
    title: '页面显示刷新',
    caption: '真实页面切换、刷新频率限制',
    group: '自动请求',
  },
  {
    id: 'debounce',
    number: '07',
    title: '防抖搜索',
    caption: '连续输入、首尾执行、最长等待',
    group: '频率控制',
  },
  {
    id: 'throttle',
    number: '08',
    title: '节流',
    caption: '密集触发、首尾执行、调用次数对比',
    group: '频率控制',
  },
  {
    id: 'retry',
    number: '09',
    title: '错误重试',
    caption: '可控失败、后台恢复、取消重试',
    group: '可靠性',
  },
  {
    id: 'cache',
    number: '10',
    title: '缓存与共享',
    caption: '双实例、请求去重、SWR、缓存失效',
    group: '数据处理',
  },
  {
    id: 'network',
    number: '11',
    title: '真实 uni.request',
    caption: 'RequestTask、网络中止、旧 API 兼容',
    group: '跨端适配',
  },
] as const
export type Scenario = typeof scenarios[number]['id']

export type DemoParams = [label: string, delay?: number, fail?: boolean]
export interface DemoData {
  label: string
  sequence: number
  delay: number
  time: string
  nested: {
    count: number
  }
}
export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (error && typeof error === 'object' && 'errMsg' in error) {
    return String(error.errMsg)
  }
  return error
    ? String(error)
    : ''
}
interface LogEntry {
  id: number
  time: string
  message: string
}
export function useDemoLog(): {
  entries: Ref<LogEntry[]>
  log: (message: string) => void
  clear: () => void
} {
  const entries = ref<{
    id: number
    time: string
    message: string
  }[]>([])
  let history: typeof entries.value = []
  let sequence = 0
  let disposed = false
  onScopeDispose(() => {
    disposed = true
  })
  function log(message: string): void {
    if (disposed) {
      return
    }
    history = [
      {
        id: ++sequence,
        time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
        message,
      },
      ...history,
    ].slice(0, 40)
    entries.value = history
  }
  function clear(): void {
    history = []
    entries.value = []
  }
  return { entries, log, clear }
}
/** 用可控的本地异步服务观察 useRequest，不依赖公共接口的延迟和可用性。 */
export function useDemoService(log: (message: string) => void, settings: {
  name?: string
  abortable?: () => boolean
  failure?: () => boolean
} = {}): {
  service: (label: string, delay?: number, fail?: boolean) => RequestPromise<DemoData>
  calls: Ref<number>
  completed: Ref<number>
  aborted: Ref<number>
} {
  const calls = ref(0)
  const completed = ref(0)
  const aborted = ref(0)
  let sequence = 0
  let completeCount = 0
  let abortCount = 0
  const pending = new Set<() => void>()
  function service(label: string, delay = 700, fail = false): RequestPromise<DemoData> {
    const current = ++sequence
    calls.value = sequence
    const prefix = `${settings.name ?? 'service'} #${current}`
    const shouldFail = fail || (settings.failure?.() ?? false)
    log(`${prefix} 开始 · ${label} · ${delay}ms`)
    let abort!: () => void
    const promise = new Promise<DemoData>((resolve, reject) => {
      let finished = false
      const timer = setTimeout(() => {
        if (finished) {
          return
        }
        finished = true
        pending.delete(abort)
        completed.value = ++completeCount
        if (shouldFail) {
          log(`${prefix} 失败`)
          reject(new Error(`${prefix} 模拟失败`))
        }
        else {
          log(`${prefix} 返回 · ${label}`)
          resolve({
            label,
            sequence: current,
            delay,
            time: new Date().toLocaleTimeString('zh-CN'),
            nested: { count: 0 },
          })
        }
      }, delay)
      abort = () => {
        if (finished) {
          return
        }
        finished = true
        clearTimeout(timer)
        pending.delete(abort)
        aborted.value = ++abortCount
        log(`${prefix} 底层中止`)
        reject(new RequestCanceledError())
      }
      pending.add(abort)
    }) as RequestPromise<DemoData>
    if (settings.abortable?.() ?? true) {
      promise.abort = abort
    }
    return promise
  }
  onScopeDispose(() => pending.forEach(abort => abort()))
  return { service, calls, completed, aborted }
}
/** 演示用的连续输入与竞态操作也随组件销毁清理。 */
export function useDemoTimers(): {
  later: (callback: () => void, delay: number) => void
  clear: () => void
} {
  const timers = new Set<ReturnType<typeof setTimeout>>()
  function later(callback: () => void, delay: number): void {
    const timer = setTimeout(() => {
      timers.delete(timer)
      callback()
    }, delay)
    timers.add(timer)
  }
  function clear(): void {
    timers.forEach(timer => clearTimeout(timer))
    timers.clear()
  }
  onScopeDispose(clear)
  return { later, clear }
}
