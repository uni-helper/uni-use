# useScanCode

返回一个函数。调用该函数后，打开扫码界面。

```typescript
import { useScanCode } from '@uni-helper/uni-use'

const scan = useScanCode({
  /* 配置 */
})
scan() // 打开扫码界面
```

调用时可以传入新配置。新配置覆盖原有配置。

```typescript
scan({
  /* 新配置 */
})
```

## 注意

uni-app-x 的 Web 端不支持扫码。调用失败时进入 `fail` 回调。

合并规则使用对象展开运算符。
