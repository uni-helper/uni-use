# usePreferredLanguage

获取语言偏好。

```typescript
import { usePreferredLanguage } from '@uni-helper/uni-use'

const language = usePreferredLanguage()
```

## 平台差异

- uni-app-x 的 App 端：读取 `getDeviceInfo().osLanguage`。系统语言变化时，值不更新。
- 其他平台：读取 `getLocale()`，并监听 `onLocaleChange`。

`osLanguage` 需要 App 4.18 或更高版本。
