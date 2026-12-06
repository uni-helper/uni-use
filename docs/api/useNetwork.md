# useNetwork

获取网络信息。

```typescript
import { useNetwork } from '@uni-helper/uni-use'

const { type, isWifi, is2g, is3g, is4g, is5g, isEthernet, isUnknown, isOnline, isOffline }
  = useNetwork()
```

## 注意

- 第一次读取完成前，`type` 为 `unknown`。此时 `isOffline` 为 `false`。
- `onNetworkStatusChange` 需要 App 4.81 或更高版本。低版本只读取一次网络类型。
