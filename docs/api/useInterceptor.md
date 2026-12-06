# useInterceptor

给 uni-app 方法注册拦截器。支持同步方法。

`invoke` 返回 `false` 时，跳过本拦截器的后续回调。

```typescript
import { useInterceptor } from '@uni-helper/uni-use'

const stop = useInterceptor('request', {
  invoke: (args) => {
    args[0].url = `https://www.example.com/${args[0].url}`
  },
  success: (response) => {
    console.log('interceptor-success', response)
    response.data.code = 1
  },
  fail: (error) => {
    console.log('interceptor-fail', error)
  },
  complete: () => {
    console.log('interceptor-complete')
  },
})

stop() // 删除拦截器
```

## 回调

| 回调 | 时机 | 参数 |
| --- | --- | --- |
| `invoke` | 调用原方法前 | 原方法的参数数组。返回 `false` 时跳过后续回调 |
| `success` | 方法成功时 | 方法的返回值 |
| `fail` | 方法失败时 | 错误对象 |
| `complete` | 方法结束时 | 无 |

## 注意

- 本函数替换 `uni[method]`。同一方法只包装一次。
- 本函数克隆调用方的参数对象，不修改原对象。
- 作用域停止时自动删除拦截器。
- uni-app-x 的 `uni` 对象是否允许替换尚未验证。真机验证前不要依赖此函数。
