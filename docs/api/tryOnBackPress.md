# tryOnBackPress

尝试绑定 `onBackPress` 生命周期。

- 在组件内调用时，直接绑定。
- 不在组件内调用时，按 `interval` 重试。默认重试 3 次。
- 超过重试次数后抛出异常。

前两个参数和 `onBackPress` 一致。

```typescript
import { tryOnBackPress } from '@uni-helper/uni-use'

tryOnBackPress((e) => {
  if (e.from === 'navigateBack') {
    // ...
  }

  if (e.from === 'backbutton') {
    // ...
  }
}, null, {
  retry: 5, // 可选
  interval: 100, // 可选
})
```

## 注意

微信小程序和支付宝小程序没有 `onBackPress`。这两个平台不能使用本函数。
