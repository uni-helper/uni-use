# useRequest

封装 `uni.request`。接口对标 `@vueuse/integrations` 的 `useAxios` 14.3.0。用法参见 <https://vueuse.org/integrations/useAxios/>。

返回值包含 `task`。你可以自行操作 task。

## 配置

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `immediate` | 传入 URL 时为 `true` | 自动开始请求 |
| `shallow` | `true` | 用 `shallowRef` 存 `data` |
| `abortPrevious` | `true` | 新请求开始时中止上一个请求 |
| `resetOnExecute` | `false` | 执行前把 `data` 重置为初始值 |
| `initialData` | - | 初始数据 |
| `onSuccess` | - | 请求成功时的回调 |
| `onError` | - | 请求错误时的回调 |
| `onFinish` | - | 请求结束时的回调 |

## 注意

- 重复调用 `execute()` 时，只有最后一次的结果会写入状态。
- `abortPrevious` 为 `false` 时，旧请求继续执行，但结果不写入状态。
- 只传入配置对象时，`immediate` 默认是 `false`。传入 `immediate: true` 时，使用配置中的 `url` 开始请求。
- 无效 URL 的 `execute()` 也遵守 `abortPrevious`。
- 调用 `abort()` 后，`await` 立即结束，不抛错误。
- 没有传入 URL 或 URL 为空字符串时，`execute()` 返回的 thenable 以错误拒绝。
- 传入 `initialData` 时，`data` 的类型是 `Ref<T>`。否则是 `Ref<T | undefined>`。

uni-app-x 的差异见 [uni-app-x 支持](/guide/uni-app-x)。
