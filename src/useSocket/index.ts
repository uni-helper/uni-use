import type { ComputedRef, Ref } from 'vue'
import type { Fn, MaybeComputedRef } from '../types'
import { computed, ref, shallowRef, watch } from 'vue'
import { tryOnScopeDispose } from '../tryOnScopeDispose'
import { tryOnUnload } from '../tryOnUnload'
import { toValueRef, useIntervalFn } from '../utils'

/** 对标 @vueuse/core v10.7.1 useWebSocket */

export type SocketTask = UniApp.SocketTask

/** 待发消息的上限。断线期间生效。 */
const MAX_BUFFERED_DATA = 100

export type SocketStatus = 'OPEN' | 'CONNECTING' | 'CLOSED'

const DEFAULT_PING_MESSAGE = 'ping'

export interface UseSocketOptions {
  onConnected?: (task: SocketTask, result: UniApp.OnSocketOpenCallbackResult) => void
  onClosed?: (task: SocketTask, result: UniApp.OnSocketCloseOptions) => void
  onError?: (task: SocketTask, error: UniApp.GeneralCallbackResult) => void
  onMessage?: (task: SocketTask, result: UniApp.OnSocketMessageCallbackResult) => void

  /**
   * 每 x 毫秒发送一次心跳
   *
   * @default false
   */
  heartbeat?:
    | boolean
    | {
      /**
       * 心跳消息
       *
       * @default 'ping'
       */
      message?: string | ArrayBuffer

      /**
       * 间隔，单位毫秒
       *
       * @default 1000
       */
      interval?: number

      /**
       * 心跳响应的超时时间，单位毫秒
       *
       * @default 1000
       */
      pongTimeout?: number
    }

  /**
   * 允许自动重连
   *
   * @default false
   */
  autoReconnect?:
    | boolean
    | {
      /**
       * 最大重连次数
       *
       * 也可以传入函数。返回 true 表示需要重连。
       *
       * @default -1
       */
      retries?: number | (() => boolean)

      /**
       * 重连延迟，单位毫秒
       *
       * @default 1000
       */
      delay?: number

      /** 达到最大重连次数时触发 */
      onFailed?: Fn
    }

  /**
   * 自动打开连接
   *
   * @default true
   */
  immediate?: boolean

  /**
   * 自动关闭连接
   *
   * @default true
   */
  autoClose?: boolean

  /**
   * 启用多实例
   *
   * @default false
   */
  multiple?: boolean

  /** 请求头 */
  headers?: Record<string, any>

  /**
   * 请求方法
   *
   * @default 'GET'
   */
  method?: 'OPTIONS' | 'GET' | 'HEAD' | 'POST' | 'PUT' | 'DELETE' | 'TRACE' | 'CONNECT'

  /**
   * 子协议列表
   *
   * @default [ ]
   */
  protocols?: string[]
}

export interface UseSocketReturn<T> {
  /** websocket 收到的最新数据 */
  data: Ref<T | null>

  /** 当前连接状态。取值为 OPEN、CONNECTING 或 CLOSED */
  status: Ref<SocketStatus>

  /** 当前连接是否处于 OPEN 状态 */
  isOpen: ComputedRef<boolean>

  /** 当前连接是否处于 CONNECTING 状态 */
  isConnecting: ComputedRef<boolean>

  /** 当前连接是否处于 CLOSED 状态 */
  isClosed: ComputedRef<boolean>

  /** 关闭 websocket 连接 */
  close: SocketTask['close']

  /**
   * 打开 websocket 连接
   *
   * 已有连接时，先关闭它，再打开新连接。
   */
  open: Fn

  /**
   * 发送数据
   *
   * @param data
   * @param useBuffer 连接未打开时，把数据存入缓冲区，等连接打开后发送。默认 true。
   */
  send: (data: string | ArrayBuffer, useBuffer?: boolean) => boolean

  /** SocketTask 实例 */
  task: Ref<SocketTask | undefined>
}

function resolveNestedOptions<T>(options: T | true): T {
  if (options === true) {
    return {} as T
  }
  return options
}

/**
 * 响应式的 Socket 客户端
 *
 * https://uniapp.dcloud.net.cn/api/request/websocket.html
 */
export function useSocket<Data = any>(
  url: MaybeComputedRef<string | URL | undefined>,
  options: UseSocketOptions = {},
): UseSocketReturn<Data> {
  const {
    onConnected,
    onClosed,
    onError,
    onMessage,
    heartbeat = false,
    autoReconnect = false,
    immediate = true,
    autoClose = true,
    multiple = false,
    headers,
    method = 'GET',
    protocols = [],
  } = options

  const data: Ref<Data | null> = ref(null)
  const status = ref<SocketStatus>('CLOSED')
  const isOpen = computed(() => status.value === 'OPEN')
  const isConnecting = computed(() => status.value === 'CONNECTING')
  const isClosed = computed(() => status.value === 'CLOSED')
  // task 是平台句柄。不能用 ref 包成代理，否则身份判断永远不相等。
  const taskRef = shallowRef<SocketTask | undefined>()
  const urlRef = toValueRef(url)

  let heartbeatPause: Fn | undefined
  let heartbeatResume: Fn | undefined

  let explicitlyClosed = false
  let retried = 0

  let bufferedData: (string | ArrayBuffer)[] = []

  let pongTimeoutWait: ReturnType<typeof setTimeout> | undefined
  let retryTimeout: ReturnType<typeof setTimeout> | undefined

  const _sendBuffer = (): void => {
    if (bufferedData.length > 0 && taskRef.value && status.value === 'OPEN') {
      for (const buffer of bufferedData) {
        taskRef.value.send({ data: buffer })
      }
      bufferedData = []
    }
  }

  const resetHeartbeat = (): void => {
    clearTimeout(pongTimeoutWait)
    pongTimeoutWait = undefined
  }

  const resetRetry = (): void => {
    if (retryTimeout != null) {
      clearTimeout(retryTimeout)
      retryTimeout = undefined
    }
  }

  // 1000 表示正常关闭
  // https://developer.mozilla.org/en-US/docs/Web/API/CloseEvent/code
  // https://uniapp.dcloud.net.cn/api/request/socket-task.html#sockettask-close
  const close: SocketTask['close'] = ({ code = 1000, reason } = {}) => {
    resetRetry()
    explicitlyClosed = true
    status.value = 'CLOSED'
    bufferedData = []
    resetHeartbeat()
    heartbeatPause?.()
    if (!taskRef.value) {
      return
    }
    taskRef.value.close({ code, reason })
    // 立即丢掉引用。旧 task 的 onClose 不会再改状态或触发重连。
    taskRef.value = undefined
  }

  const send = (data: string | ArrayBuffer, useBuffer = true): boolean => {
    if (!taskRef.value || status.value !== 'OPEN') {
      if (useBuffer) {
        bufferedData.push(data)
        // 断线期间只保留最近的消息。避免内存持续增长。
        if (bufferedData.length > MAX_BUFFERED_DATA) {
          bufferedData.shift()
        }
      }
      return false
    }
    _sendBuffer()
    taskRef.value.send({ data })
    return true
  }

  const _init = (): void => {
    if (explicitlyClosed || urlRef.value === undefined) {
      return
    }

    const task = uni.connectSocket({
      url: urlRef.value,
      multiple,
      header: headers,
      method,
      protocols,
      complete: () => {
        // 只为满足类型
      },
    } as UniApp.ConnectSocketOption) as unknown as UniApp.SocketTask
    taskRef.value = task
    status.value = 'CONNECTING'

    task.onOpen((result) => {
      if (taskRef.value !== task) {
        return
      }
      status.value = 'OPEN'
      // 连上后清零。长连接偶发断线时，不消耗重试次数。
      retried = 0
      onConnected?.(task, result)
      heartbeatResume?.()
      _sendBuffer()
    })

    task.onClose((result) => {
      if (taskRef.value === task) {
        status.value = 'CLOSED'
        taskRef.value = undefined
      }
      resetHeartbeat()
      heartbeatPause?.()
      onClosed?.(task, result)

      // 已换成别的连接时不重连。避免同时打开两条连接。
      if (explicitlyClosed || !autoReconnect || (taskRef.value != null && taskRef.value !== task)) {
        return
      }
      const { retries = -1, delay = 1000, onFailed } = resolveNestedOptions(autoReconnect)
      retried += 1
      if (typeof retries === 'number' && (retries < 0 || retried <= retries)) {
        retryTimeout = setTimeout(_init, delay)
      }
      else if (typeof retries === 'function' && retries()) {
        retryTimeout = setTimeout(_init, delay)
      }
      else { onFailed?.() }
    })

    task.onError((error) => {
      onError?.(task, error)
    })

    task.onMessage((result) => {
      if (taskRef.value !== task) {
        return
      }
      if (heartbeat) {
        resetHeartbeat()
        const { message = DEFAULT_PING_MESSAGE } = resolveNestedOptions(heartbeat)
        if (result.data === message) {
          return
        }
      }
      data.value = result.data
      onMessage?.(task, result)
    })
  }

  if (heartbeat) {
    const {
      message = DEFAULT_PING_MESSAGE,
      interval = 1000,
      pongTimeout = 1000,
    } = resolveNestedOptions(heartbeat)

    const { pause, resume } = useIntervalFn(
      () => {
        send(message, false)
        if (pongTimeoutWait != null) {
          return
        }
        pongTimeoutWait = setTimeout(() => {
          // 明确关闭连接，避免重试。
          close({})
        }, pongTimeout)
      },
      interval,
      { immediate: false },
    )

    heartbeatPause = pause
    heartbeatResume = resume
  }

  if (autoClose) {
    tryOnUnload(() => close({}))
    tryOnScopeDispose(() => close({}))
  }

  const open = (): void => {
    resetRetry()
    close({})
    explicitlyClosed = false
    retried = 0
    _init()
  }

  if (immediate) {
    watch(urlRef, open, { immediate: true })
  }

  return {
    data,
    status,
    isOpen,
    isConnecting,
    isClosed,
    close,
    send,
    open,
    task: taskRef,
  }
}
