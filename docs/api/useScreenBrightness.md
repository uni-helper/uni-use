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
