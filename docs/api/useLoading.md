# useLoading

返回两个函数。`showLoading` 显示加载提示框，`hideLoading` 隐藏加载提示框。

```typescript
import { useLoading } from '@uni-helper/uni-use'

const { showLoading, hideLoading } = useLoading({
  /* 配置 */
})
showLoading() // 显示加载提示框

hideLoading() // 隐藏加载提示框
```

`showLoading` 也返回隐藏函数。

```typescript
import { useLoading } from '@uni-helper/uni-use'

const { showLoading } = useLoading({
  /* 配置 */
})
const hide = showLoading()
```

调用时可以传入新配置。新配置覆盖原有配置。

```typescript
showLoading({
  /* 新配置 */
})
```

合并规则使用对象展开运算符。
