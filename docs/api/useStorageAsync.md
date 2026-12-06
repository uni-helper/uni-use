# useStorageAsync

::: warning 已废弃
请改用 [`useStorage`](./useStorage)。
:::

封装 uni-app 的异步 storage。实现参考 `@vueuse/core` v10.7.1 的 `useStorageAsync`。

官方文档：<https://uniapp.dcloud.net.cn/api/storage/storage.html>

```typescript
import { useStorageAsync } from '@uni-helper/uni-use'

const token = useStorageAsync('authorization', '')

token.value = 'authorization-token'

console.log(token.value)
```

## 注意

用法与 [`useStorage`](./useStorage) 相同。
