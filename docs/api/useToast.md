# useToast

返回一个函数。调用该函数后，显示消息提示框。

```typescript
import { useToast } from '@uni-helper/uni-use'

const showToast = useToast({
  /* 配置 */
})
const hideToast = showToast() // 显示消息提示框
hideToast() // 隐藏消息提示框
```

调用时可以传入新配置。新配置覆盖原有配置。

```typescript
showToast({
  /* 新配置 */
})
```

合并规则使用对象展开运算符。
