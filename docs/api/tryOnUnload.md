# tryOnUnload

尝试绑定 `onUnload` 生命周期。

- 在组件内调用时，直接绑定。
- 不在组件内调用时，按 `interval` 重试。默认重试 3 次。
- 超过重试次数后，按 `runFinally` 直接执行，或抛出异常。`runFinally` 默认 `true`。

```typescript
import { tryOnUnload } from '@uni-helper/uni-use'

tryOnUnload(() => {
  // ...
})
```
