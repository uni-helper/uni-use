# useClipboardData

获取和设置剪切板数据。第一个参数是初始值。

```typescript
import { useClipboardData } from '@uni-helper/uni-use'

const clipboardData = useClipboardData('')

console.log('clipboardData', clipboardData.value) // 读取剪切板
clipboardData.value = 'abc' // 设置剪切板
```

本函数在初始化时读取一次剪切板。之后的值随剪切板变化。

## 配置

```typescript
import { useClipboardData } from '@uni-helper/uni-use'

const clipboardData = useClipboardData('', { showToast: false })
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `showToast` | `true` | 操作后显示提示框 |
| `listenToClipboardDataChanges` | `true` | 监听 `setClipboardData` 引起的剪切板变化 |
| `onError` | `console.error` | 错误回调 |

## 注意

const clipboardData = useClipboardData('', {
  onError: (error) => {
    console.log(error)
  }
})
```
