# useRequest

管理异步请求。service 调用方式对齐 [vue-hooks-plus useRequest](https://inhiblabcore.github.io/vue-hooks-plus/zh/hooks/useRequest/quick-start) 的常用能力。原有的 URL 调用方式继续可用。

支持 uni-app Vue 3 和 uni-app-x 蒸汽模式 + TypeScript。详细限制见 [uni-app-x 支持](/guide/uni-app-x)。

## 快速开始

先用 [createRequestService](./createRequestService) 把 `uni.request` 配置转换成 service。适配器返回响应中的 `data`，并保留中止任务的能力。

```vue
<script setup lang="ts">
import { createRequestService, useRequest } from '@uni-helper/uni-use'

interface User {
  id: number
  name: string
}

const getUser = createRequestService<User, [number]>(id => ({
  url: `https://example.com/api/users/${id}`,
  method: 'GET',
}))

const { data, loading, error, refresh, cancel } = useRequest(getUser, {
  defaultParams: [1],
})
</script>

<template>
  <view>
    <text v-if="loading">加载中</text>
    <text v-else-if="error">请求失败</text>
    <text v-else>{{ data?.name }}</text>
    <button @click="refresh()">
      刷新
    </button>
    <button @click="cancel()">
      取消
    </button>
  </view>
</template>
```

service 也可以是已有的异步函数。不依赖 Axios 或 VueUse。

```ts
const request = useRequest(async (name: string) => ({ name }), {
  manual: true,
})

const user = await request.runAsync('小明')
request.mutate(old => old && { ...old, name: '小红' })
request.refresh()
```

## 手动执行与生命周期

默认在初始化时执行 service。`manual: true` 关闭自动执行。

`run` 返回 `void`，并处理请求异常。你可以通过 `error` 和 `onError` 读取异常。`runAsync` 返回本次执行的 Promise，调用方需要处理拒绝。

```ts
const request = useRequest(getUser, {
  manual: true,
  onBefore: params => console.log('开始', params),
  onSuccess: (data, params) => console.log('成功', data, params),
  onError: (error, params) => console.log('失败', error, params),
  onFinally: (params, data, error) => console.log('结束', params, data, error),
})

try {
  const user = await request.runAsync(1)
  console.log(user.name)
}
catch (error) {
  console.log(error)
}
```

成功顺序是 `onBefore` → service → `onSuccess` → `onFinally`。失败顺序是 `onBefore` → service → `onError` → `onFinally`。`formatResult` 抛出的异常也按请求失败处理。

## 取消与并发

同一实例只保留最后一次执行。新执行会取消上一次执行。取消、被替代、作用域销毁和 `ready: false` 都会使对应的 `runAsync` 以 `RequestCanceledError` 拒绝。取消不会触发 `onError` 或 `onFinally`。

```ts
import { RequestCanceledError } from '@uni-helper/uni-use'

try {
  await request.runAsync(1)
}
catch (error) {
  if (!(error instanceof RequestCanceledError)) {
    throw error
  }
}
```

这是与上游的一个差异：取消后的 Promise 会明确结束，不会一直等待。

普通 Promise 不能中止网络传输。此时取消只屏蔽本次结果。`createRequestService` 返回可中止的 Promise，此时会调用 `RequestTask.abort()`。你自己的 service 也可以在返回的 Promise 上提供 `abort()` 和 `task`。

在组件或 `effectScope` 内调用时，作用域销毁会自动清理请求、监听和定时器。在组件外使用时，建议放在 `effectScope` 中，并通过 `scope.stop()` 清理全部资源。`cancel()` 停止执行并移除本实例的缓存订阅，保留依赖监听。自动模式下，后续依赖变化仍可发起新请求。

## 就绪状态与依赖刷新

`ready` 为 `false` 时不发请求。自动模式下，每次变为 `true` 都会使用 `defaultParams` 发起请求。手动模式下，变为 `true` 不自动执行。

```ts
import { ref } from 'vue'

const ready = ref(false)
const keyword = ref('')
const request = useRequest(() => search(keyword.value), {
  ready,
  refreshDeps: [keyword],
  debounceWait: 300,
})

ready.value = true
```

`refreshDeps` 接受 Vue watch 监听源数组，支持 ref、getter 和响应式对象。依赖变化时使用上次参数刷新。`refreshDepsAction` 可以替代默认的刷新动作。这两项只在自动模式生效。

`refreshDeps: true` 使用 `watchEffect` 收集 service 同步读取的依赖。异步等待之后的读取不能被收集。使用缓存、防抖或节流时，service 可能延后执行或不执行，请使用显式的监听源数组。

## loading 延迟与结果格式化

```ts
const request = useRequest(async () => ({
  user: { name: '小明' }
}), {
  loadingDelay: 200,
  formatResult: response => response.user,
  initialData: { name: '访客' },
})
```

`loadingDelay` 只延迟 `loading` 变为 `true`，不延迟请求。请求提前完成时不显示 loading。`formatResult` 的返回值作为 `data`、`runAsync` 的结果和成功回调参数。`initialData` 可以是 ref，更新 `data` 时会同步该 ref。

## 轮询与页面显示刷新

```ts
const request = useRequest(getUser, {
  defaultParams: [1],
  pollingInterval: 5000,
  pollingWhenHidden: false,
  pollingErrorRetryCount: 3,
  refreshOnWindowFocus: true,
  focusTimespan: 5000,
})
```

每次请求结束后再等待 `pollingInterval`。请求不会因轮询重叠。`cancel()` 停止轮询。再次调用 `run/runAsync` 可以重新开始。手动模式首次调用前不轮询。`pollingInterval` 支持 ref 和 getter，设为 `0` 暂停定时，之后设为正数恢复。

`pollingWhenHidden: false` 在页面隐藏时暂停轮询，页面显示时恢复。连续失败超过 `pollingErrorRetryCount` 后停止轮询。`-1` 表示不限次数。

`refreshOnWindowFocus` 在本库中指页面或 App 显示。页面事件使用 `@dcloudio/uni-app` 的 `onShow/onHide`。平台提供 `uni.onAppShow/onAppHide` 时，也监听 App 事件。页面和 App 都可见时才恢复。`focusTimespan` 限制显示刷新频率。

这里不监听浏览器的 `window.focus` 或 `document.visibilitychange`。在页面的 `setup` 中调用，才能绑定页面生命周期。uni-app-x 由编译器将生命周期解析到对应的蒸汽模式运行时。

## 防抖与节流

```ts
const searchRequest = useRequest(search, {
  manual: true,
  debounceWait: 300,
  debounceMaxWait: 1000,
})

searchRequest.run('a')
searchRequest.run('ab')
searchRequest.run('abc')
```

防抖默认只执行最后一次调用。`debounceLeading` 控制首次执行，`debounceTrailing` 控制末次执行。`debounceMaxWait` 限制持续输入时的最长等待时间。

节流使用 `throttleWait`，默认首次和末次都执行。`throttleLeading` 和 `throttleTrailing` 可以分别关闭这两次执行。不要同时启用防抖和节流。

合并到同一次执行的 `runAsync` 都会收到最后一次参数对应的结果。`cancel()` 会拒绝等待队列。等待时间和两端执行配置都支持 ref 和 getter。

## 错误重试

```ts
const request = useRequest(getUser, {
  defaultParams: [1],
  retryCount: 3,
  retryInterval: 1000,
})
```

`retryCount` 是首次失败后的重试次数，`-1` 表示无限重试。不配置 `retryInterval` 时，依次等待 2、4、8 秒，最长等待 30 秒。

与上游一致，`runAsync` 仍以本次错误拒绝。重试在后台执行，并更新状态和触发生命周期回调。取消、新请求和作用域销毁会清理重试。隐藏页面暂停轮询时，独立配置的错误重试仍可执行。

新调用进入防抖或节流队列时，就会清除旧的轮询和重试调度。在 `onError` 或 `onFinally` 中排队新请求后，旧执行不会再次安排重试。

## 缓存与共享

```ts
import { clearCache } from '@uni-helper/uni-use'

const request = useRequest(getUser, {
  defaultParams: [1],
  cacheKey: params => `user:${params?.[0] ?? 1}`,
  staleTime: 10000,
  cacheTime: 300000,
})

clearCache('user:1')
clearCache(['user:1', 'user:2'])
clearCache()
```

相同 key 共用正在执行的 service Promise，并同步成功数据和 `mutate` 的结果。共享请求只有在最后一个使用者取消时才中止。相同 key 应使用相同的数据类型和格式化规则。请求参数、身份或接口不同，需要不同的 key。

取消会保留本实例已有的数据，并停止接收共享请求的结果和其他实例的缓存更新。其他使用者继续执行。再次实际执行请求或显式调用 `mutate` 时，本实例恢复对应 key 的订阅。

初始化时恢复缓存数据和上次参数。缓存陈旧时先显示旧值，再发请求。缓存新鲜时直接返回缓存。`staleTime` 默认 `0`，`-1` 表示始终新鲜。缓存命中也会执行本次生命周期回调。

`cacheTime` 默认 5 分钟，`0` 不保存，`-1` 永不过期。只缓存成功结果，缓存保存在当前 JS 运行时内存中。`clearCache` 删除存储的结果，不清空实例已显示的数据，也不中止正在执行的请求。活动请求成功后可以重新写入缓存。

## service 返回值

| 字段 | 说明 |
| --- | --- |
| `data` | 响应数据，默认使用 shallowRef |
| `loading` | 是否执行中，可配置显示延迟 |
| `error` | 最近一次执行的异常，类型为 unknown |
| `params` | 最近一次执行的参数数组 |
| `task` | service 暴露的原始 RequestTask，用 shallowRef 保存 |
| `run(...params)` | 手动执行，返回 void |
| `runAsync(...params)` | 手动执行，返回 Promise，失败或取消时拒绝 |
| `refresh()` | 使用最近参数调用 run |
| `refreshAsync()` | 使用最近参数调用 runAsync |
| `cancel()` | 取消当前执行、等待队列、轮询和重试，并停止本实例的缓存同步 |
| `mutate(valueOrUpdater)` | 更新数据，并同步同 key 的缓存和实例 |

配置类型为 `UseRequestServiceOptions<TData, TParams, TRaw>`。返回值类型为 `UseRequestResult<TData, TParams>`。

## service 配置

| 配置 | 默认值 | 说明 |
| --- | --- | --- |
| `manual` | `false` | 关闭自动执行 |
| `defaultParams` | `[]` | 初始化和 ready 恢复时的参数 |
| `initialData` | `undefined` | 初始数据，支持 ref |
| `shallow` | `true` | 是否用 shallowRef 保存 data |
| `ready` | `true` | 请求执行门槛，支持 ref/getter |
| `refreshDeps` | 无 | watch 监听源数组或自动收集开关 |
| `refreshDepsAction` | 无 | 自定义依赖刷新动作 |
| `loadingDelay` | `0` | loading 延迟毫秒数，支持 ref/getter |
| `formatResult` | 无 | 转换 service 结果 |
| `onBefore/onSuccess/onError/onFinally` | 无 | 生命周期回调 |
| `pollingInterval` | `0` | 轮询间隔毫秒数，支持 ref/getter |
| `pollingWhenHidden` | `true` | 页面隐藏时继续轮询 |
| `pollingErrorRetryCount` | `-1` | 轮询连续错误的重试次数 |
| `refreshOnWindowFocus` | `false` | 页面或 App 显示时刷新，支持 ref/getter |
| `focusTimespan` | `5000` | 显示刷新的最短间隔，支持 ref/getter |
| `debounceWait` | `0` | 防抖等待毫秒数，支持 ref/getter |
| `debounceLeading/debounceTrailing` | `false/true` | 防抖首次/末次执行，支持 ref/getter |
| `debounceMaxWait` | 无 | 防抖最长等待毫秒数，支持 ref/getter |
| `throttleWait` | `0` | 节流等待毫秒数，支持 ref/getter |
| `throttleLeading/throttleTrailing` | `true/true` | 节流首次/末次执行，支持 ref/getter |
| `retryCount` | `0` | 错误重试次数 |
| `retryInterval` | 指数退避 | 错误重试间隔毫秒数 |
| `cacheKey` | 无 | 字符串或接收参数数组的 key 函数 |
| `staleTime` | `0` | 缓存新鲜时间毫秒数 |
| `cacheTime` | `300000` | 缓存保留时间毫秒数 |

本实现覆盖上述常用能力，不包含上游的插件、middleware、Provider、DevTools、并发写入模式和自定义缓存后端。

## 原有 URL 调用方式

```ts
const request = useRequest<User>('https://example.com/api/user', {}, {
  immediate: false,
})

await request.execute()
console.log(request.data.value)
```

此调用方式继续对标 VueUse 的 `useAxios`。返回 `task`、`response`、`data`、`error`、`isFinished`、`isLoading`、`isAborted`、`isCanceled`、`execute`、`abort` 和 `cancel`。

配置类型继续使用 `UseRequestOptions<T>`。配置包括 `immediate`、`shallow`、`initialData`、`resetOnExecute`、`onSuccess`、`onError` 和 `onFinish`。

- 重复调用 `execute()` 时，只有最后一次的结果写入状态。
- 调用 `abort()` 后，await 结束，不抛取消错误。
- 没有传入 URL 时，`execute()` 返回的 thenable 以错误拒绝。
- service 模式的轮询、重试、缓存等配置只用于函数作为首参的调用方式。
