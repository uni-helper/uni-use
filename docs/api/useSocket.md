# useSocket

封装 uni-app 的 WebSocket。接口对标 `@vueuse/core` v10.7.1。用法参见 <https://vueuse.org/core/useWebSocket/>。

返回值包含 `task`。你可以自行操作 task。

## 注意

- 断线期间最多缓存 100 条待发消息。超出后丢弃最早的消息。
- `heartbeat` 和 `autoReconnect` 默认关闭。
- uni-app-x 不支持 `multiple` 和 `method` 参数。传入时忽略。

uni-app-x 的差异见 [uni-app-x 支持](/guide/uni-app-x)。
