# useQuery

获取页面参数。参数在页面 `onLoad` 时写入。

```vue
<script setup>
import { useQuery } from '@uni-helper/uni-use'

const { query } = useQuery()
// 跳转：uni.navigateTo({ url: '/pages/detail?id=123&name=test' })
// query.value = { id: '123', name: 'test' }
</script>
```

## 读取指定参数

```vue
<script setup>
import { useQuery } from '@uni-helper/uni-use'

const { value: userId } = useQuery('id')
const { value: userName } = useQuery('name')
// userId.value = '123'
// userName.value = 'test'
</script>
```

## 解析 JSON

默认开启 JSON 解析。

```vue
<script setup>
import { useQuery } from '@uni-helper/uni-use'

const { value: resData } = useQuery('resData')

// 跳转：
// uni.navigateTo({
//   url: '/pages/detail?resData=' + encodeURIComponent(JSON.stringify({
//     id: 123,
//     details: { amount: 50 }
//   }))
// })
//
// resData.value = { id: 123, details: { amount: 50 } }
</script>
```

## 关闭 JSON 解析

```ts
// 关闭全部解析
const { query } = useQuery(undefined, { parseJson: false })

// 只关闭指定参数的解析
const { value } = useQuery('data', { parseJson: false })
```

## 响应式键名

```vue
<script setup>
import { useQuery } from '@uni-helper/uni-use'

const paramKey = ref('id')
const { value } = useQuery(paramKey)

paramKey.value = 'name' // value 自动更新
</script>
```

## 解析规则

1. 值不是字符串时，原样返回。
2. 值去掉首尾空白。
3. 值形如 `{...}` 或 `[...]` 时，尝试 `JSON.parse`。
4. 解析失败后做 URL 解码。`+` 视为空格。然后再尝试解析。
5. 都不成功时返回原值。

因此 `'123'` 和 `'true'` 保持为字符串。

## 返回值

```typescript
interface UseQueryReturn {
  // 所有页面参数
  query: Ref<Record<string, any>>
  // 指定 key 的参数值。没有传入 key 时为 null
  value: ComputedRef<any>
}
```

## tryParseJson

解析单个值。规则与上节相同。

```ts
import { tryParseJson } from '@uni-helper/uni-use'

tryParseJson('{"id":123}') // { id: 123 }
tryParseJson('%7B%22id%22%3A123%7D') // { id: 123 }
tryParseJson('hello') // 'hello'
tryParseJson('{"invalid":}') // '{"invalid":}'
```

## 注意

- 解析在 `onLoad` 中执行。解析失败不抛错误。
- 参数值在页面生命周期内保持响应式。
- 跳转时用 `encodeURIComponent` 处理特殊字符。
