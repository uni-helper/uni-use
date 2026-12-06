# useGlobalData

获取和设置应用实例的 `globalData`。第一个参数是默认值。

```typescript
import { useGlobalData } from '@uni-helper/uni-use'

const globalData = useGlobalData({})
```

## 配置

需要 `shallowRef` 时，在第二个参数中设置。数据很大时，`shallowRef` 可以减少开销。

```typescript
useGlobalData({}, { shallow: true })
```

## 注意

推荐使用 [pinia](https://pinia.vuejs.org/zh/) 管理状态。`globalData` 只适合简单场景。
