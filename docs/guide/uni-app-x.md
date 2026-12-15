# uni-app-x 支持

本库支持 uni-app-x 的蒸汽模式（vapor），不支持 VDOM 模式。蒸汽模式的逻辑层是 TS/JS，本库按标准 npm 包引入。

## 版本要求

| 能力 | 最低版本 |
| --- | --- |
| 蒸汽模式 | HBuilderX 5.0（鸿蒙）、5.11（iOS）、5.21（Android） |
| `uni.getClipboardData`、`uni.setClipboardData` | App 4.71 |
| `uni.scanCode` | App 4.71 |
| `uni.onNetworkStatusChange` | App 4.81 |
| `uni.showLoading`、`uni.showModal` | App 4.61 |
| `uni.getScreenBrightness`、`uni.setScreenBrightness` | App 5.08，鸿蒙 4.81 |
| `createSelectorQuery().fields` | App 4.25 |
| `createSelectorQuery().context` | App 5.04 |
| `getDeviceInfo().osLanguage` | App 4.18 |

## 页面生命周期

库代码显式从 `@dcloudio/uni-app` 导入生命周期。uni-app-x 构建把它解析到 `dist-x` 产物，`onShow` 和 `onHide` 已别名到 `onPageShow` 和 `onPageHide`。

所以 `tryOnLoad`、`tryOnShow`、`tryOnHide`、`tryOnReady`、`tryOnUnload`、`useQuery`、`useVisible` 的用法不变。

`onBackPress` 在微信小程序和支付宝小程序没有实现。返回键监听只生效于 App 和 Web。

## 平台差异

| 函数 | 差异 |
| --- | --- |
| `useRequest` | service 模式的页面显示刷新和轮询可见性使用 `onShow/onHide`。App 事件存在时补充监听。`createRequestService` 通过 `uni.request` 发请求，用原始 RequestTask 中止 |
| `usePreferredDark` | App 读 `getDeviceInfo().osTheme`，监听 `onOsThemeChange`。Web 和小程序读 `getAppBaseInfo().hostTheme`，监听 `onHostThemeChange`。uni-app 保持 `onThemeChange` |
| `usePreferredLanguage` | App 读 `getDeviceInfo().osLanguage`。该字段没有变更事件。其他平台用 `getLocale` 和 `onLocaleChange` |
| `useProvider` | 只有 App 实现 `uni.getProvider`。其他平台调用时抛出错误 |
| `useRouter` | `currentUrl` 去掉前导斜杠。各平台格式一致 |
| `useSocket` | `multiple` 和 `method` 不受支持。传入时忽略 |
| `usePageScroll` | App 的 `selector` 只支持一级 class 选择器。不支持 ID 选择器 |

## 已知限制

`useInterceptor` 直接替换 `uni[method]`。uni-app-x 的 `uni` 对象是否允许替换尚未验证。依赖它的 `useStorage` 跨实例同步、`useScreenBrightness` 和 `useClipboardData` 的变化监听需要真机确认。

`uni.scanCode` 和屏幕亮度在 Web 没有实现。调用失败时走各自的 `fail` 回调或 `onError`，本库不加额外判断。

## 相关

- [uni-app-x 文档](https://doc.dcloud.net.cn/uni-app-x/)
- [蒸汽模式](https://doc.dcloud.net.cn/uni-app-x/app-vapor.html)
