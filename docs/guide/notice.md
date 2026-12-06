# 注意事项

## 限制

小程序和移动应用有以下限制：

- 缺少部分全局变量，例如 `window` 和 `navigator`。
- 功能依赖 uni-app 的 API。uni-app 没有实现的能力无法使用。
- 不支持顶层 `await`。

开发网页时，优先直接使用 `vue`。这样可以避免环境判断代码，也能使用完整的 `vueuse`。

## 构建

`@uni-helper/uni-use` 用 `tsdown` 把 uni API 之外的部分转译到 `ES2017`（`ES8`）。uni API 由 uni-app 官方插件在项目构建时处理。

### Vite

`vite + vue3` 项目先设置 `build.target` 为 `ES6`。

```typescript
import uni from '@dcloudio/vite-plugin-uni'
import { defineConfig } from 'vite'

// https://vitejs.dev/config/
export default defineConfig({
  build: {
    target: 'es6',
    cssTarget: 'chrome61', // https://cn.vitejs.dev/config/build-options.html#build-csstarget
  },
  plugins: [
    // ...,
    uni(),
    // ...,
  ],
})
```

然后在 `src/main.ts` 或 `src/main.js` 中添加 polyfill。下面是 [core-js](https://github.com/zloirock/core-js) 的示例。使用前请先安装 `core-js`。也可以使用 [es-shims](https://github.com/es-shims)。

```typescript
// 按需添加 polyfill
// import 'core-js/actual/object/values'
import { createSSRApp } from 'vue'
import App from './App.vue'
import 'core-js/actual/array/iterator'
import 'core-js/actual/promise'
import 'core-js/actual/object/assign'
import 'core-js/actual/promise/finally'

export function createApp() {
  const app = createSSRApp(App)
  return {
    app,
  }
}
```

微信小程序的 JavaScript 支持度见 [wechat-miniprogram/miniprogram-compat](https://github.com/wechat-miniprogram/miniprogram-compat)。`vue3` 要求基础库 2.11.2 或更高版本。2.11.2 对应 `chrome>=53,ios>=10`。

## EventBus

需要 EventBus 时，请使用 [VueUse - useEventBus](https://vueuse.org/core/useeventbus/#useeventbus)、[mitt](https://github.com/developit/mitt) 或 [nanoevents](https://github.com/ai/nanoevents)。本库不提供此功能。
