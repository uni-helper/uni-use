# useProvider

设置服务供应商参数。返回一个函数，调用后获取服务供应商。

```typescript
import { useProvider } from '@uni-helper/uni-use'

const getProvider = useProvider({
  /* 配置 */
})
getProvider() // 获取服务供应商
```

调用时可以传入新配置。新配置覆盖原有配置。

```typescript
getProvider({
  /* 新配置 */
})
```

## 注意

uni-app-x 只在 App 端实现 `uni.getProvider`。其他平台调用时抛出 `TypeError`。

合并规则使用对象展开运算符。
