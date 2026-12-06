# useScreenBrightness

获取和设置屏幕亮度。第一个参数是初始值。

```typescript
import { useScreenBrightness } from '@uni-helper/uni-use'

const screenBrightness = useScreenBrightness(0.5)

console.log('screenBrightness', screenBrightness.value) // 读取亮度
screenBrightness.value = 0 // 设置亮度
```

## 配置

```typescript
import { useScreenBrightness } from '@uni-helper/uni-use'

const screenBrightness = useScreenBrightness(0.5, {
  onError: (error) => {
    console.log(error)
  },
})
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `listenToScreenBrightnessChanges` | `true` | 监听 `setScreenBrightness` 引起的亮度变化 |
| `onError` | `console.error` | 错误回调 |

## 注意

- uni-app-x 需要 App 5.08 或更高版本，鸿蒙 4.81 或更高版本。
- Web 端不支持亮度。错误进入 `onError`。
