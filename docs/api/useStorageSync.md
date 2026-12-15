# useStorageSync

封装 uni-app 的同步 storage。

官方文档：<https://uniapp.dcloud.net.cn/api/storage/storage.html>

```typescript
import { useStorageSync } from '@uni-helper/uni-use'

const token = useStorageSync('authorization', '')

token.value = 'authorization-token' // 写入

console.log(token.value) // 读取
```

## 注意

- 赋值后立即写入。写入完成前会阻塞当前线程。
- 需要非阻塞写入时，使用 [`useStorage`](./useStorage)。
- 不需要和 uni 原生 storage 混用时，优先使用 [`useStorage`](./useStorage)。
- `flush` 默认是 `'sync'`。
- 自定义 `storage` 没有 `getStorageInfoSync` 时，空字符串按缺失处理。
