# usePreferredDark

获取暗黑主题偏好。

```typescript
import { usePreferredDark } from '@uni-helper/uni-use'

const prefersDark = usePreferredDark()
```

## 主题来源

本函数按顺序读取主题：

1. uni-app-x 的 App 端：`getDeviceInfo().osTheme`
2. uni-app-x 的 Web 和小程序：`getAppBaseInfo().hostTheme`
3. uni-app：`getSystemInfoSync().osTheme`

本函数按顺序监听变化：

1. `onOsThemeChange`（uni-app-x 的 App 端）
2. `onHostThemeChange`（uni-app-x 的 Web 和小程序）
3. `onThemeChange`（uni-app）

## 注意

uni-app-x 不支持 `appTheme` 手动切换。如需此功能，请直接调用 `uni.setAppTheme`。
