# useRequest

封装 `uni.request`。接口对标 `@vueuse/core` v10.7.1。用法参见 <https://vueuse.org/integrations/useAxios/>。

返回值包含 `task`。你可以自行操作 task。

## 注意

- 重复调用 `execute()` 时，只有最后一次的结果会写入状态。
- 调用 `abort()` 后，`await` 立即结束，不抛错误。
- 没有传入 URL 时，`execute()` 返回的 thenable 以错误拒绝。

uni-app-x 的差异见 [uni-app-x 支持](/guide/uni-app-x)。
