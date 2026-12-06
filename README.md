# @uni-helper/uni-use

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/uni-helper/uni-use@main/logo.svg" alt="logo" width="256" height="256" />
</p>

<p align="center">
  <a href="https://github.com/uni-helper/uni-use/blob/main/LICENSE"><img src="https://img.shields.io/github/license/uni-helper/uni-use?style=for-the-badge&labelColor=005947&color=eee" alt="License"></a>
  <a href="https://github.com/uni-helper/uni-use/stargazers"><img src="https://img.shields.io/github/stars/uni-helper/uni-use?style=for-the-badge&labelColor=005947&color=eee" alt="GitHub Stars"></a>
  <a href="https://npmx.dev/package/@uni-helper/uni-use"><img src="https://img.shields.io/npm/v/@uni-helper/uni-use?style=for-the-badge&labelColor=005947&color=eee" alt="NPM version"></a>
  <a href="https://npmx.dev/package/@uni-helper/uni-use"><img src="https://img.shields.io/npm/dm/@uni-helper/uni-use?style=for-the-badge&labelColor=005947&color=eee" alt="npm downloads"></a>
</p>
<p align="center">
  <a href="https://github.com/ModyQyW"><img src="https://img.shields.io/badge/Author-ModyQyW-blue?style=for-the-badge" alt="Author"></a>
  <a href="https://github.com/edwinhuish"><img src="https://img.shields.io/badge/Maintainer-edwinhuish-blue?style=for-the-badge" alt="Maintainer"></a>
</p>

`uni-app (vue3)` 组合式工具集，同时支持 `uni-app-x` 蒸汽模式。要求 `node >= 18`。

也可以直接询问 AI <a href="https://deepwiki.com/uni-helper/uni-use"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki"></a>。

## 安装

```shell
npm install @uni-helper/uni-use
```

本包不依赖 `@vueuse/core`。安装本包即可。

<details>
  <summary>yarn v2 或以上</summary>
  <p>请参考 <a href="https://yarnpkg.com/configuration/yarnrc/#nodeLinker">文档</a> 设置 <code>nodeLinker</code> 为 <code>node_modules</code>。</p>
</details>

<details>
  <summary>pnpm</summary>
  <p>请参考 <a href="https://pnpm.io/settings#publicHoistPattern">文档</a> 设置 <code>publicHoistPattern</code> 为 <code>['*']</code>（pnpm 11 及以前写作 <code>shamefully-hoist=true</code>）。</p>
</details>

## 使用

```ts
import { tryOnLoad } from '@uni-helper/uni-use'

tryOnLoad(() => {
  console.log('onLoad')
})
```

全部函数见[函数列表](https://uni-helper.github.io/uni-use/api/)。

### 和 `unplugin-auto-import` 结合使用

```typescript
// vite.config.ts
import uni from '@dcloudio/vite-plugin-uni'
import { uniuseAutoImports } from '@uni-helper/uni-use'
import autoImport from 'unplugin-auto-import/vite'
import { defineConfig } from 'vitest/config'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    autoImport({
      imports: [
        uniuseAutoImports(),
      ],
    }),
    uni({ /* ... */ }),
  ],
})
```

### TypeScript

本包用 [TypeScript](https://www.typescriptlang.org/) 开发。包内自带类型声明。

### EventBus

需要 EventBus 时，请使用 [VueUse - useEventBus](https://vueuse.org/core/useeventbus/#useeventbus)、[mitt](https://github.com/developit/mitt) 或 [nanoevents](https://github.com/ai/nanoevents)。本库不提供此功能。

## 限制

- 小程序和移动应用缺少部分全局变量，例如 `window` 和 `navigator`。
- 功能依赖 uni-app 的 API。uni-app 没有实现的能力无法使用。
- 不支持顶层 `await`。

开发网页时，优先直接使用 `vue`。这样可以避免环境判断代码，也能使用完整的 `vueuse`。

细节见[注意事项](https://uni-helper.github.io/uni-use/guide/notice)。

## 构建

本包用 `tsdown` 构建。`uni` API 之外的部分转译到 `ES2017`（`ES8`）。`uni` API 由 uni-app 官方插件处理。

Vite 项目需要 `build.target: 'es6'` 和相应 polyfill。步骤见[注意事项](https://uni-helper.github.io/uni-use/guide/notice#构建)。

## 资源

- [文档](https://uni-helper.github.io/uni-use/)
- [改动日志](https://github.com/uni-helper/uni-use/blob/main/CHANGELOG.md)

## 贡献者

<a href="https://github.com/uni-helper/uni-use/graphs/contributors">
  <img alt="Contributors" src="https://contrib.rocks/image?repo=uni-helper/uni-use" />
</a>

## 参与贡献

请阅读[贡献指南](./CONTRIBUTING.md)。

## 许可证

[MIT](https://github.com/uni-helper/uni-use/blob/main/LICENSE)

## 致谢

- [vueuse](https://vueuse.org/) [#1073](https://github.com/vueuse/vueuse/pull/1073)
- [taro-hooks](https://taro-hooks-innocces.vercel.app/)
- [tob-use](https://tob-use.netlify.app/)
