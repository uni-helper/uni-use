# useStorage

封装 uni-app 的异步 storage。实现参考 `@vueuse/core` v10.7.1 的 `useStorageAsync`。

官方文档：<https://uniapp.dcloud.net.cn/api/storage/storage.html>

```typescript
import { useStorage } from '@uni-helper/uni-use'

const token = useStorage('authorization', '')

token.value = 'authorization-token' // 写入

console.log(token.value) // 读取
```

## 注意

- 赋值后 ref 立即更新。写入 storage 默认有 100ms 防抖。
- `flush: 'sync'` 时立即写入。
- 同一个 key 在全应用共用一份数据。第一次调用的配置决定数据行为。
- 所有使用该 key 的组件卸载后，数据从共享表中释放。
- 和 `getStorageSync` 混用时，`getStorageSync` 可能读不到刚写入的值。
- 需要同步写入时，使用 [`useStorageSync`](./useStorageSync)。

## 配置

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `deep` | `true` | 监听深层变化 |
| `listenToStorageChanges` | `true` | 监听 `setStorage`、`removeStorage` 和 `clearStorage` |
| `mergeDefaults` | `false` | 合并默认值和缓存值。值为函数时自定义合并 |
| `serializer` | 按值类型选择 | 自定义序列化 |
| `onError` | `console.error` | 错误回调 |
| `shallow` | `false` | 用 `shallowRef` 存值 |
| `initOnMounted` | `false` | 等组件挂载后再读取 |
| `storage` | `uni` | 自定义 storage 实现 |
| `flush` | `'pre'` | 写入时机 |
