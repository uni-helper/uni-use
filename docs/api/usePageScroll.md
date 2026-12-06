# usePageScroll

监听页面滚动，并控制滚动位置。

```typescript
import { usePageScroll } from '@uni-helper/uni-use'

const { scrollTop } = usePageScroll({
  onPageScroll: true,
})
```

## 注意

- `onPageScroll` 参数必须传入。uni-app 要在页面代码里找到这个关键词，才会注册滚动事件。
- 给 `scrollTop` 赋值后调用 `uni.pageScrollTo`。
- 给 `scrollToSelector.value` 赋新值时滚动到目标元素。
- uni-app-x 的 App 端只支持一级 class 选择器。不支持 ID 选择器。
- 页面不可滚动时，`onPageScroll` 不触发。
