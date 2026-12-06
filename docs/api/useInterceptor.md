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
