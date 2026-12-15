# createRequestService

把 `uni.request` 配置转换成可中止的 [useRequest](./useRequest) service。支持 uni-app Vue 3 和 uni-app-x 蒸汽模式 + TypeScript。

## 用法

```ts
import { createRequestService, useRequest } from '@uni-helper/uni-use'

interface User {
  id: number
  name: string
}

const getUser = createRequestService<User, [number]>(id => ({
  url: `https://example.com/api/users/${id}`,
  method: 'GET',
}))

const request = useRequest(getUser, { manual: true })
const user = await request.runAsync(1)
request.cancel()
```

固定配置不需要声明参数元组。

```ts
const getUser = createRequestService<User>({
  url: 'https://example.com/api/user',
})

const request = useRequest(getUser)
```

## 行为

- 每次执行 service 都创建新的 Promise 和 RequestTask。
- 成功时返回 `response.data`，类型由 `TData` 指定。不做运行时数据校验。
- 失败时以 uni 原始错误拒绝。
- 保留配置中的 `success`、`fail` 和 `complete` 回调。
- 返回的 Promise 带 `abort()` 和原始 `task`，useRequest 会自动读取它们。
- 中止时以 `RequestCanceledError` 拒绝，并调用底层 `task.abort()`。

HTTP 状态遵循 `uni.request`：收到 4xx 或 5xx 响应也可能进入 success。需要按状态码拒绝时，请自行编写 service 并检查完整响应。

uni-app-x 的底层 RequestTask 保持原始对象身份。useRequest 用 shallowRef 保存它。

## 类型

```ts
function createRequestService<TData = unknown, TParams extends unknown[] = []>(
  config: UniApp.RequestOptions | ((...params: TParams) => UniApp.RequestOptions),
): UseRequestService<TData, TParams>
```

接口字段和平台限制参见 [uni.request 官方文档](https://uniapp.dcloud.net.cn/api/request/request.html)。
