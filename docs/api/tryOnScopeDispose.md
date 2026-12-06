# tryOnScopeDispose

安全调用 `onScopeDispose`。在 effect 作用域内调用时注册回调。不在作用域内时不做任何事。

```typescript
import { tryOnScopeDispose } from '@uni-helper/uni-use'

tryOnScopeDispose(() => {
  // ...
})
```
