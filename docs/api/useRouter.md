# useRouter

封装路由操作和页面栈信息。

```ts
import { useRouter } from '@uni-helper/uni-use'
import { tabBar } from '@/pages.json'

const router = useRouter({
  // 尝试跳转 tabBar 页面。默认 true
  tryTabBar: true,
  // pages.json 的 tabBar 列表。全局配置，只配置一次
  tabBarList: tabBar.list,
})

router.switchTab({ url: '/pages/tabbar/tabbar1' }) // 切换 tabBar 页面
router.navigate({ url: '/pages/topics/index' }) // 路由跳转
router.redirect({ url: '/pages/auth/login' }) // 重定向
router.reLaunch({ url: '/pages/auth/login' }) // 重定向并清空页面栈
router.back() // 返回上一页
```

`navigate` 和 `redirect` 的参数和 uni-app 一致。`tryTabBar` 为 `true` 时，本函数先判断目标是否为 tabBar 页面。

## 返回值

| 名称 | 说明 |
| --- | --- |
| `pages` | 当前页面栈 |
| `current` | 当前页 |
| `currentUrl` | 当前页路由 |
| `prev` | 上一页 |
| `prevUrl` | 上一页路由 |
| `switchTab` | 切换 tabBar 页面 |
| `navigate` | 路由跳转 |
| `redirect` | 重定向 |
| `reLaunch` | 重定向并清空页面栈 |
| `back` | 返回上一页 |

`page`、`route`、`prevPage` 和 `prevRoute` 已废弃。请改用 `current`、`currentUrl`、`prev` 和 `prevUrl`。

## 注意

- 路由值不带前导斜杠。例如 `pages/index/index`。
- 页面栈在 `navigateTo`、`redirectTo`、`reLaunch`、`switchTab`、`navigateBack` 之后刷新。
- App 和 Web 还会监听返回键。微信小程序和支付宝小程序没有返回键事件。
