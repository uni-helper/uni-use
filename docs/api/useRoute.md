# useRoute

获取当前页的路由信息。

```typescript
import { useRoute } from '@uni-helper/uni-use'

const route = useRoute()
```

::: warning 已废弃
请改用 `useRouter().currentUrl`。
:::

## 注意

uni-app-x 的路由去掉前导斜杠。例如 `pages/index/index`。
