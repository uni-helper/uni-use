import type { Mock } from 'vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRouter } from '../src/useRouter'
import { useSetup } from './index'

/** 测试里按需注入全局 getCurrentPages */
const globalWithPages = globalThis as unknown as { getCurrentPages?: () => unknown[] }

/** h5 的 uni 桩没有路由方法。按需补上并记录调用。 */
function stubRouter() {
  const switchTab = vi.fn((options: any) => {
    options.success?.({ errMsg: 'switchTab:ok' })
    options.complete?.({ errMsg: 'switchTab:ok' })
  })
  const navigateTo = vi.fn((options: any) => {
    options.success?.({ errMsg: 'navigateTo:ok' })
    options.complete?.({ errMsg: 'navigateTo:ok' })
  })
  Object.assign(uni, {
    switchTab,
    navigateTo,
    addInterceptor: vi.fn(),
  })
  return { switchTab, navigateTo }
}

describe('useRouter', () => {
  beforeEach(() => {
    globalWithPages.getCurrentPages = () => []
  })

  afterEach(() => {
    delete globalWithPages.getCurrentPages
    for (const name of ['switchTab', 'navigateTo', 'addInterceptor']) {
      delete (uni as unknown as Record<string, Mock | undefined>)[name]
    }
  })

  it('pages.json 风格的 tabBar 路径（没有前导斜杠）也会走 switchTab', () => {
    const { switchTab, navigateTo } = stubRouter()

    const router = useSetup(() =>
      useRouter({
        tabBarList: [
          { pagePath: 'pages/index/index' },
        ],
      }),
    )

    router.navigate({ url: '/pages/index/index' })

    expect(switchTab).toHaveBeenCalledOnce()
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('带前导斜杠的 tabBar 路径同样命中', () => {
    const { switchTab, navigateTo } = stubRouter()

    const router = useSetup(() =>
      useRouter({
        tabBarList: ['/pages/mine/index'],
      }),
    )

    router.redirect({ url: '/pages/mine/index' })

    expect(switchTab).toHaveBeenCalledOnce()
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('uni-app-x 的页面路由去掉前导斜杠', () => {
    stubRouter()
    globalWithPages.getCurrentPages = () => [
      { route: '/pages/detail/index' },
    ]

    const router = useSetup(() => useRouter())

    expect(router.currentUrl).toBe('pages/detail/index')
  })

  it('普通页面仍然走 navigateTo', () => {
    const { switchTab, navigateTo } = stubRouter()

    const router = useSetup(() =>
      useRouter({
        tabBarList: [
          { pagePath: 'pages/index/index' },
        ],
      }),
    )

    router.navigate({ url: '/pages/detail/index' })

    expect(navigateTo).toHaveBeenCalledOnce()
    expect(switchTab).not.toHaveBeenCalled()
  })

  it('带回调的路由 Promise 仍返回接口结果和错误', async () => {
    const { switchTab } = stubRouter()
    const router = useSetup(() => useRouter({ tabBarList: [] }))
    const success = vi.fn(() => undefined)
    const fail = vi.fn(() => undefined)

    await expect(router.switchTab({ url: '/pages/index/index', success }))
      .resolves
      .toEqual({ errMsg: 'switchTab:ok' })
    expect(success).toHaveBeenCalledWith({ errMsg: 'switchTab:ok' })

    switchTab.mockImplementationOnce((options: { fail?: (err: unknown) => void, complete?: (err: unknown) => void }) => {
      options.fail?.({ errMsg: 'switchTab:fail' })
      options.complete?.({ errMsg: 'switchTab:fail' })
    })

    await expect(router.switchTab({ url: '/pages/index/index', fail }))
      .rejects
      .toEqual({ errMsg: 'switchTab:fail' })
    expect(fail).toHaveBeenCalledWith({ errMsg: 'switchTab:fail' })
  })

  it('未设置 tabBarList 时回退不重复触发用户回调', async () => {
    const { switchTab, navigateTo } = stubRouter()
    switchTab.mockImplementation((options: { fail?: (err: unknown) => void }) => {
      options.fail?.({ errMsg: 'switchTab:fail' })
    })
    const router = useSetup(() => useRouter({ tabBarList: [] }))
    const fail = vi.fn()
    const success = vi.fn()
    const complete = vi.fn()

    await expect(router.navigate({
      url: '/pages/detail/index',
      success,
      fail,
      complete,
    })).resolves.toEqual({ errMsg: 'navigateTo:ok' })

    expect(switchTab).toHaveBeenCalledOnce()
    expect(navigateTo).toHaveBeenCalledOnce()
    expect(fail).not.toHaveBeenCalled()
    expect(success).toHaveBeenCalledOnce()
    expect(complete).toHaveBeenCalledOnce()
  })
})
