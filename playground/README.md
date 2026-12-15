# Playground

在仓库根目录启动 H5：

```bash
rtk pnpm -C playground dev:h5
```

打开终端中的本地地址。在首页点击「useRequest 请求演示」。也可以直接访问 `/#/pages/request/index`。

## useRequest 实验室

每个场景提供操作说明、实时状态、service 调用计数、配置代码和事件日志。切换场景会销毁旧实例，清理请求、依赖监听和定时器。

| 场景 | 可以观察的行为 |
| --- | --- |
| 基础与生命周期 | 自动执行、run/runAsync、refresh/refreshAsync、失败处理、cancel、mutate、回调顺序 |
| Ready 与依赖刷新 | ready 阻止执行、显式依赖、watchEffect 自动依赖、自定义刷新动作 |
| 取消与竞态 | 慢请求被快请求替代、Promise 拒绝、迟到结果隔离、可选的底层中止 |
| Loading 与格式化 | 快请求不闪 loading、慢请求延迟显示、formatResult、外部初始 ref、shallow 对比 |
| 轮询 | 启停、动态间隔、间隔为零、页面隐藏暂停、连续失败上限 |
| 页面显示刷新 | 真实页面跳转、返回刷新、focusTimespan、动态开关 |
| 防抖搜索 | 快速输入合并、leading/trailing、maxWait、合并 runAsync、取消等待队列 |
| 节流 | 高频触发与实际请求计数、leading/trailing、动态等待时间 |
| 错误重试 | 可控的失败次数、后台重试恢复、重试耗尽、取消重试 |
| 缓存与共享 | 双实例去重、mutate 同步、5 秒新鲜期、SWR、15 秒回收、动态 key、清理缓存、部分取消 |
| 真实 uni.request | createRequestService、原始 RequestTask、网络取消、旧 URL 调用方式 |

前 10 个场景使用本地异步 service，能固定延迟和失败次数。最后一个场景请求 `https://jsonplaceholder.typicode.com`。

轮询和显示刷新场景可进入临时页面。此操作触发真实的 `onHide/onShow`。浏览器标签切换不等同于 uni 页面切换。

缓存场景的 key 独立于其他页面。离开场景后会清除本场景缓存。

## 微信小程序

```bash
rtk pnpm -C playground dev:mp-weixin
```

在微信开发者工具导入 `playground/dist/dev/mp-weixin`。真实请求场景需要配置合法请求域名。

当前 playground 是普通 uni-app 项目。uni-app-x 蒸汽模式的设备验证需要 HBuilderX 项目。
