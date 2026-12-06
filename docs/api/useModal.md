# useModal

返回一个函数。调用该函数后，显示模态弹窗。

```typescript
import { useModal } from '@uni-helper/uni-use'

const showModal = useModal({
  /* 配置 */
})
showModal() // 显示模态弹窗
```

调用时可以传入新配置。新配置覆盖原有配置。

```typescript
showModal({
  /* 新配置 */
})
```

合并规则使用对象展开运算符。
