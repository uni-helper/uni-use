# useActionSheet

返回一个函数。调用该函数后，从底部弹出操作菜单。

```typescript
import { useActionSheet } from '@uni-helper/uni-use'

const showActionSheet = useActionSheet({
  /* 配置 */
})
showActionSheet() // 从底部弹出操作菜单
```

调用时可以传入新配置。新配置覆盖原有配置。

```typescript
showActionSheet({
  /* 新配置 */
})
```

合并规则使用对象展开运算符。
