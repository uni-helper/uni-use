import type { ComputedRef, Ref } from 'vue'
import type { RequiredOnly } from '../types'
import { computed, shallowRef } from 'vue'
import { tryOnBackPress } from '../tryOnBackPress'
import { pathResolve } from '../utils'

/** 获取当前页面栈信息 */
// UniPage 是原生对象。不能用 ref 包成代理。
const pages = shallowRef<Page.PageInstance[]>([])
const pageLength = computed(() => pages.value.length) // 使用 computed 可触发依赖项更新

/** 获取当前页信息 */
// 不用 at()。部分平台不支持它。
const current = computed(() => pages.value?.[pageLength.value - 1])
/** 获取前一页信息 */
const prev = computed(() =>
  pageLength.value > 1
    ? pages.value[pageLength.value - 2]
    : pages.value?.[pageLength.value - 1],
)

/** 获取当前页路由信息。uni-app-x 的 UniPage.route 带前导斜杠，此处统一去掉。 */
const currentUrl = computed(() => current.value?.route?.replace(/^\//, '') || '/')
/** 获取前一页路由信息 */
const prevUrl = computed(() => prev.value?.route?.replace(/^\//, ''))

let tabBarUrls: string[] = []

let isAddInterceptors = false
let isBindBackPress = false

function initIfNotInited(): void {
  // 安装默认路由拦截器
  if (!isAddInterceptors) {
    isAddInterceptors = true

    uni.addInterceptor('navigateTo', { complete: refreshCurrentPages })
    uni.addInterceptor('redirectTo', { complete: refreshCurrentPages })
    uni.addInterceptor('reLaunch', { complete: refreshCurrentPages })
    uni.addInterceptor('switchTab', { complete: refreshCurrentPages })
    uni.addInterceptor('navigateBack', { complete: refreshCurrentPages })
  }

  // 监听实体返回键和顶部导航栏返回按钮
  if (!isBindBackPress) {
    isBindBackPress = true

    tryOnBackPress((e) => {
      if (e.from === 'navigateBack') {
        return
      }
      refreshCurrentPages()
    }).catch(() => {
      isBindBackPress = false
    })
  }

  // 每次初始化都更新一次
  refreshCurrentPages()
}

function refreshCurrentPages(): void {
  pages.value = getCurrentPages()
}

function wrapPromiseOptions<T>(
  opts: T,
  resolve: (res: unknown) => void,
  reject: (err: unknown) => void,
): T & {
  success: (res: unknown) => void
  fail: (err: unknown) => void
  complete?: (res?: unknown) => void
} {
  const { fail, success, complete } = opts as T & {
    fail?: (err: unknown) => unknown
    success?: (res: unknown) => unknown
    complete?: (res?: unknown) => unknown
  }

  return {
    ...opts,
    success: (res: unknown) => {
      resolve(res)
      success?.(res)
    },
    fail: (err: unknown) => {
      reject(err)
      fail?.(err)
    },
    complete,
  }
}

/** 切换 tabBar 页面 */
function switchTab(options: UniNamespace.SwitchTabOptions): Promise<any> {
  return new Promise((resolve, reject) => {
    uni.switchTab(wrapPromiseOptions(options, resolve, reject))
  })
}

function navigateTo(options: UniNamespace.NavigateToOptions): Promise<any> {
  return new Promise((resolve, reject) => {
    uni.navigateTo(wrapPromiseOptions(options, resolve, reject))
  })
}

function redirectTo(options: UniNamespace.RedirectToOptions): Promise<any> {
  return new Promise((resolve, reject) => {
    uni.redirectTo(wrapPromiseOptions(options, resolve, reject))
  })
}

/** 重定向。清空当前页面栈。 */
function reLaunch(options: UniNamespace.ReLaunchOptions): Promise<any> {
  return new Promise((resolve, reject) => {
    uni.reLaunch(wrapPromiseOptions(options, resolve, reject))
  })
}

/** 返回上一页 */
function back(options?: UniNamespace.NavigateBackOptions): Promise<any> {
  return new Promise((resolve, reject) => {
    uni.navigateBack(wrapPromiseOptions(options || {}, resolve, reject))
  })
}

/** 路由跳转。tryTabBar 为 true 时，自动判断是否 tabBar 页面。 */
function trySwitchTab<FN extends typeof navigateTo | typeof redirectTo>(
  tryTabBar: boolean,
  forward: FN,
  options: Parameters<FN>[0],
): Promise<any> {
  // 不尝试 tabBar 页面。直接跳转。
  if (!tryTabBar) {
    return forward(options)
  }

  // 未设置 tabBarList。先尝试 switchTab，失败后再跳转。
  if (tabBarUrls.length === 0) {
    const probeOptions: Record<string, unknown> = { ...options }
    delete probeOptions.success
    delete probeOptions.fail
    delete probeOptions.complete
    return switchTab(probeOptions as unknown as UniNamespace.SwitchTabOptions).then(
      (res) => {
        try {
          options.success?.(res)
        }
        finally {
          options.complete?.(res)
        }
        return res
      },
      () => forward(options),
    )
  }

  const url = typeof options.url === 'string'
    ? options.url
    : options.url.toString()

  // 是 tabBar 页面时直接调用 switchTab。
  if (isTabBarPath(url)) {
    return switchTab(options)
  }

  // 不是 tabBar 页面。直接跳转。
  return forward(options)
}

/** 去掉前导斜杠、结尾斜杠和查询串。这样 pages.json 的 pagePath 可以直接和解析后的路由比较。 */
function normalizePath(path: string): string {
  return path.split('?')[0].replace(/^\//, '').replace(/\/$/, '')
}

function isTabBarPath(path: string): boolean {
  const target = normalizePath(pathResolve(path))
  return tabBarUrls.some(url => normalizePath(url) === target)
}

/** pages.json 的 tabBar 列表项。本库只用到 pagePath。 */
interface UniTabBarItem {
  pagePath?: string
}

type TabBarItem = RequiredOnly<UniTabBarItem, 'pagePath'>

export interface UseRouterOptions {
  /**
   * 尝试跳转 tabBar 页面
   *
   * 开启后 navigate 和 redirect 先尝试 switchTab。
   *
   * @default true
   */
  tryTabBar?: boolean
  /**
   * 全局配置。只配置一次。
   *
   * tryTabBar 开启时用于判断目标页面。填入 pages.json 的 tabBar 列表，或只填 tabBar 页面的 url 数组。
   */
  tabBarList?: Array<TabBarItem | string>
}

/** useRouter 的返回值。 */
export interface UseRouterReturn {
  /** 获取当前页面栈信息 */
  pages: Ref<Page.PageInstance[]>
  /** 获取当前页信息 */
  current: ComputedRef<Page.PageInstance | undefined>
  /** @deprecated 请改用 current */
  page: ComputedRef<Page.PageInstance | undefined>
  /** 获取当前页路由信息 */
  currentUrl: ComputedRef<string>
  /** @deprecated 请改用 currentUrl */
  route: ComputedRef<string>
  /** 获取前一页信息 */
  prev: ComputedRef<Page.PageInstance | undefined>
  /** @deprecated 请改用 prev */
  prevPage: ComputedRef<Page.PageInstance | undefined>
  /** 获取前一页路由信息 */
  prevUrl: ComputedRef<string | undefined>
  /** @deprecated 请改用 prevUrl */
  prevRoute: ComputedRef<string | undefined>
  /** 切换 tabBar 页面 */
  switchTab: (options: UniNamespace.SwitchTabOptions) => Promise<any>
  /** 路由跳转 */
  navigate: (options: UniNamespace.NavigateToOptions) => Promise<any>
  /** 路由重定向 */
  redirect: (options: UniNamespace.RedirectToOptions) => Promise<any>
  /** 重定向。清空当前页面栈。 */
  reLaunch: (options: UniNamespace.ReLaunchOptions) => Promise<any>
  /** 返回上一页 */
  back: (options?: UniNamespace.NavigateBackOptions) => Promise<any>
}

/**
 * 路由操作封装
 *
 * 官方文档：https://uniapp.dcloud.net.cn/api/router.html
 */
export function useRouter(options: UseRouterOptions = {}): UseRouterReturn {
  initIfNotInited()

  const { tryTabBar = true } = options

  if (options.tabBarList) {
    const urls: string[] = []
    for (const item of options.tabBarList) {
      if (typeof item === 'string') {
        urls.push(item)
      }
      else {
        urls.push(item.pagePath)
      }
    }
    tabBarUrls = urls.filter(url => !!url)
  }

  /** 路由跳转 */
  function navigate(options: UniNamespace.NavigateToOptions): Promise<any> {
    return trySwitchTab(tryTabBar, navigateTo, options)
  }

  /** 路由重定向 */
  function redirect(options: UniNamespace.RedirectToOptions): Promise<any> {
    return trySwitchTab(tryTabBar, redirectTo, options)
  }

  return {
    /** 获取当前页面栈信息 */
    pages,
    /** 获取当前页信息 */
    current,
    /** @deprecated 请改用 current */
    page: current,
    /** 获取当前页路由信息 */
    currentUrl,
    /** @deprecated 请改用 currentUrl */
    route: currentUrl,
    /** 获取前一页信息 */
    prev,
    /** @deprecated 请改用 prev */
    prevPage: prev,
    /** 获取前一页路由信息 */
    prevUrl,
    /** @deprecated 请改用 prevUrl */
    prevRoute: prevUrl,
    /** 切换 tabBar 页面。 */
    switchTab,
    /** 路由跳转 */
    navigate,
    /** 路由重定向 */
    redirect,
    /** 重定向。清空当前页面栈。 */
    reLaunch,
    /** 返回上一页 */
    back,
  }
}
