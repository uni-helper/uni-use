# uni-use

`@uni-helper/uni-use` 是 uni-app（Vue 3）和 uni-app-x 蒸汽模式的组合式工具集。每个函数一个目录。构建产物是一个 npm 包。根 `package.json` 就是发布包。workspace 里还有 `docs`（文档站）和 `playground`（演示项目）。

## Project

- 语言是 TypeScript。`tsconfig.json` 继承 `@tsconfig/node26`。它覆写 `target`、`lib`、`module`、`moduleResolution: Bundler`、`strict` 和 `resolveJsonModule`。`types: ["node", "@dcloudio/types"]` 提供全局的 `uni` 和 `plus`。
- 仓库没有 `types/` 目录。测试用的模块声明在 `test/env.d.ts`。文档站的声明在 `docs/.vitepress/env.d.ts`。`docs/tsconfig.json` 管理 `.vitepress`。
- 构建用 tsdown（`tsdown.config.ts`）。入口是 `src/index.ts`。输出 ESM、CJS 和类型声明到 `dist/`。目标 `es2017`。`fixedExtension: true` 固定 `index.mjs`、`index.cjs`、`index.d.mts` 和 `index.d.cts`。这些文件和 `exports` 一一对应。`@dcloudio/uni-cli-shared` 和 `@vue/runtime-core` 在 `deps.neverBundle` 里。ESM 产物多一个 `rolldown-runtime-*.mjs`。它是运行时帮助代码，随 `dist` 一起发布。
- **`vue` 必须留在 `peerDependencies`。** 只放在 `devDependencies` 时，tsdown 会把整个 Vue 打进产物。`dist/index.mjs` 会从 57 kB 涨到 1.1 MB。consumer 还会拿到第二份 Vue。
- Node：开发用 `26`。`.node-version` 与 `devEngines.runtime` 一致。`onFail: warn` 只警告。发布包 `engines.node` 是 `>=18`。CI 读 `.node-version`。
- pnpm `12.18.0`（`packageManager` 和 `devEngines.packageManager`）。`pnpm-workspace.yaml` 包含 `packages`（docs、playground）、`catalog`、`allowBuilds` 和 `trustPolicyExclude`。
- **所有依赖版本都写在 `catalog`。** 三个 `package.json` 只写 `"catalog:"`。改 `@dcloudio/*` 时，整组快照一起改。`vue` 和 `vite` 跟着快照走。
- 不依赖 `@vueuse/core`。用到的 6 个工具函数和 5 个类型在 `src/utils.ts` 和 `src/types.ts` 里实现。因此 `publicHoistPattern` 不再需要。原先 playground 构建失败，是因为 `@vueuse/core` 在 `@uni-helper/uni-use` 下找不到兄弟包 `@vueuse/shared`。
- `useRequest`、`useDownloadFile` 和 `useUploadFile` 共用 `src/uni-task.ts` 的状态机。三者只提供自己的 `uni.*` 调用和取数方式。`await` 使用按次新建的 thenable，不使用共享 Promise。所以重复 `execute()` 能等到新结果。
- peer 只有 `vue ^3.2.47` 和 `typescript ^5.0.0 || ^6.0.0`。后者 optional。
- 仓库没有 Git hooks、commitlint、lint-staged、prettier、publint 或 taze。质量闸门是 build、build:mp-weixin、build:h5、lint、test 和 typecheck。
- 测试用 vitest 3 和 jsdom。CI（`.github/workflows/ci.yml`）在 ubuntu、macos 和 windows 上运行 `build`、`build:mp-weixin`、`build:h5`、`lint`、`test` 和 `typecheck`。Node 版本是 22、24 和 26。

## Commands

```bash
pnpm dev              # tsdown --watch
pnpm build            # 构建到 dist/（ESM + CJS + dts，es2017）
pnpm test             # vitest，默认监听
pnpm exec vitest run  # vitest 只跑一次
pnpm typecheck        # tsc --noEmit
pnpm lint             # eslint .，只报不改
pnpm lint:fix         # 同上并自动修复
pnpm docs:dev         # 转给 docs 包：vitepress dev .
pnpm docs:build       # 转给 docs 包，产物在 docs/.vitepress/dist
pnpm release          # 维护者：bumpp
pnpm build:h5         # 构建 playground 的 H5 产物
pnpm build:mp-weixin  # 构建 playground 的微信小程序产物
pnpm -C playground dev:h5   # 跑 playground，其它平台脚本见 playground/package.json
```

只跑一个测试文件：`pnpm exec vitest run test/useRequest.test.ts`。

## Architecture

| 路径 | 职责 |
| --- | --- |
| `src/<函数名>/index.ts` | 一个函数一个目录。实现在 `index.ts` |
| `src/exports.ts` | 桶文件。按字母序 `export * from` 每个函数 |
| `src/index.ts` | 再导出 `exports.ts`。另加 `uniuseAutoImports`、`UniUseAutoImports`（已废弃）和相关类型 |
| `docs/api/<函数名>.md` | 函数的文档页。文件名就是站内路由 `/api/<函数名>` |
| `docs/api/index.md` | 文档站的函数列表页。路由是 `/api/` |
| `src/utils.ts` | 内部工具。含替代 VueUse 的 `unrefValue`、`toValueRef`、`tryOnMounted`、`watchWithFilter`、`waitFor`、`useIntervalFn`、`retryBind`。不对外导出 |
| `src/uni-task.ts` | 请求、下载和上传共用的状态机（`createUniTask`）。对外暴露 `data`、`response`、`error`、三个状态 ref、`abort` 和按需新建的 thenable。不对外导出 |
| `src/types.ts` | 公共类型。含 `ConfigurableEventFilter`、`ConfigurableFlush`、`RemovableRef` 等原先来自 VueUse 的类型 |
| `src/uni-app-x.ts` | uni-app-x 新增、`@dcloudio/types` 未声明的字段和方法（主题、系统语言）。只在运行时判断后调用。不对外导出 |
| `test/<函数名>.test.ts` | 测试。和源码分开放。只有部分函数有 |
| `test/setup.ts` | 从 `@dcloudio/uni-h5` 取 `uni` 挂到全局。固定 `UNI_PLATFORM=h5`。每个用例前清空 DOM |
| `test/mount.ts`、`test/index.ts` | `mount`、`useSetup` 和 `useInjectedSetup`。挂载组件的测试辅助 |
| `test/env.d.ts` | `@dcloudio/uni-h5` 和 `@dcloudio/uni-h5-vue` 的模块声明。两个包只发 JS |
| `vitest.config.ts` | 测试配置：alias、内联规则、jsdom、`singleFork` |
| `docs/package.json` | 文档站是独立 workspace 包。`vitepress` 的 root 是 `docs` |
| `docs/.vitepress/config.ts` | 站点配置。`cleanUrls` 去掉 `.html` 后缀。侧边栏用 tinyglobby 扫 `docs/api/*.md` 生成 |
| `docs/.vitepress/theme`、`docs/.vitepress/components` | 主题和团队组件 |
| `docs/index.md`、`docs/guide/` | 首页和指南页面 |
| `docs/public/` | 站点静态资源（`logo.svg`）。构建时原样复制到产物根目录 |
| `playground/` | uni-app 演示项目。通过 workspace 依赖引用当前源码 |
| `tsdown.config.ts` | 构建配置 |

## 同步规则

新增函数要同步四个位置。少一处，文档或发布产物就会对不上：

1. 在 `src/<函数名>/index.ts` 写实现。
2. 在 `docs/api/<函数名>.md` 写文档。
3. 在 `src/exports.ts` 按字母序加 `export * from './<函数名>';`。
4. 在 `docs/api/index.md` 的函数列表按字母序补一行。

测试放在 `test/<函数名>.test.ts`。新增用例时跟着这个约定走。

`uniuseAutoImports()` 的键来自 `Object.keys(UniUse)`，即 `exports.ts` 导出的内容。漏了 `export *` 的函数不在自动导入里，包里也导不出来。

文档站的根目录是 `docs`。路由按文件位置生成：`docs/api/index.md` → `/api/`，`docs/api/<函数名>.md` → `/api/<函数名>`。`cleanUrls` 开启，链接不带 `.html`。`base` 是 `/uni-use/`，部署在 GitHub Pages 的项目站点下。`CHANGELOG.md` 留在仓库根，不在站点里。导航直接指向 GitHub 上的文件。

测试环境必须把 `vue` alias 到 `@dcloudio/uni-h5-vue`。uni-app 运行时需要它那套 Vue 的 `injectHook` 等导出。`@dcloudio/uni-app` 也要内联。否则它拿到另一个 Vue 实例，跨实例的响应式不互通。`useStorage` 的 `watch` 不触发，用例会静默失败。

`useSocket` 的 `taskRef` 必须是 `shallowRef`。`ref` 会把平台句柄包成响应式代理。回调里的 `taskRef.value !== task` 身份判断就永远成立，旧连接的回调会照常改状态。

## Conventions

- ESLint 用 `@uni-helper/eslint-config`（套在 `@antfu/eslint-config` 上的一层）。默认风格不带分号。仓库已按它整体格式化。`eslint.config.js` 只有三处调整：关掉 `ts/explicit-function-return-type`（返回值靠 TS 推导）、开放 playground 的 `no-console`、关掉 `pnpm-workspace.yaml` 的 `pnpm/yaml-enforce-settings`。`.vscode/settings.json` 关掉保存时格式化，只跑 ESLint 修复。
- `pnpm lint` 只报告，不修改。`pnpm lint:fix` 才写文件。提交前运行 `lint`，确认没有错误。
- `docs/.vitepress/config.ts` 用 tinyglobby 的 `glob` 扫 markdown。不引入 fast-glob。
- **注释、JSDoc、提交信息和文档使用中文。** 行文按 ASD-STE100：短句、主动语态、一个句子表达一个意思。函数文件头部 JSDoc 写一句话说明和官方文档链接。
- 提交遵循 Conventional Commits。没有钩子检查格式。`release.yml` 按 `feat`、`fix`、`docs` 和 `perf` 前缀提取发布说明。前缀写错的提交不会出现在 Release 里。
- `UniUseAutoImports` 已标记 `@deprecated`。新代码用 `uniuseAutoImports()`。
- `CHANGELOG.md` 由维护者手动更新。发布新版本前，先手动补充对应版本的一节。发布流程不写它。`release.yml` 每次发布时临时生成提交摘录，作为 Release 正文。
- 只支持 uni-app-x 蒸汽模式（vapor）和 TypeScript。不支持 uni-app-x VDOM 模式和 UTS。不要加入 `@dcloudio/uni-app-x` 依赖。
