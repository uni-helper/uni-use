# useSelectorQuery

封装 `uni.createSelectorQuery`。

```typescript
import { useSelectorQuery } from '@uni-helper/uni-use'

const { select, getBoundingClientRect, getFields, getScrollOffset, getContext }
  = useSelectorQuery()

// 获取 NodesRef
const node = select('#id')

// 获取一个节点的布局信息
const rect = await getBoundingClientRect('#id')

// 获取所有 .selector 节点的布局信息。返回值是 UniApp.NodeInfo[]
const rects = await getBoundingClientRect('.selector', true)

// getFields、getScrollOffset 和 getContext 的用法与 getBoundingClientRect 相同
```

## 注意

- `getFields` 需要 App 4.25 或更高版本。
- `getContext` 需要 App 5.04 或更高版本。
- App 端的 `selector` 只支持一级 class 选择器。不支持 ID 选择器。
