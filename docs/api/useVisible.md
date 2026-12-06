# useVisible

获取当前页面的显示状态。

```typescript
import { useVisible } from '@uni-helper/uni-use'

const isVisible = useVisible()
```

## 注意

本函数在 `onShow` 时设为 `true`，在 `onHide` 时设为 `false`。uni-app-x 中这两个生命周期分别对应 `onPageShow` 和 `onPageHide`。
