# useOnline

获取在线状态。本函数基于 `useNetwork`。

```typescript
import { useOnline } from '@uni-helper/uni-use'

const isOnline = useOnline()
```

## 注意

第一次读取完成前，`isOnline` 为 `true`。此时网络类型是 `unknown`。
