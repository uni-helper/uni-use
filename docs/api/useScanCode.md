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
