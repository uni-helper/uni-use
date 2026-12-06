# 参与贡献

本指南说明环境要求、仓库结构、本地运行方法和提交 PR 前的检查。

改动较大或要新增函数时，请先到 [Issues](https://github.com/uni-helper/uni-use/issues) 说明思路。确认方向后再动手。

## 前置条件

| 依赖 | 版本 |
| --- | --- |
| Node.js | 开发用 `26`（[.node-version](https://github.com/uni-helper/uni-use/blob/main/.node-version)，`devEngines` 也写为 `26`）。发布包只要求 `>=18`（`package.json#engines`） |
| 包管理器 | `pnpm@12.18.0`（`packageManager` 和 `devEngines` 已固定。用 Corepack 启用。不要混用 npm 或 yarn） |
| Git | 行尾统一 LF（见 [.editorconfig](https://github.com/uni-helper/uni-use/blob/main/.editorconfig)） |

版本不一致时，`devEngines` 只打印警告，不阻止安装。不要依赖它发现错误的 Node 版本。

## 仓库结构

```text
.
├── .github/workflows/
│   ├── ci.yml            # push / PR 到 main 时跑构建、lint、测试和类型检查
│   ├── deploy-docs.yml   # push 到 main 时构建文档站并发到 GitHub Pages
│   └── release.yml       # push 到 main 时按 package.json 的版本号打 tag、发 npm、建 Release
├── docs/                 # 文档站（独立 workspace 包）
│   ├── .vitepress/       # 站点配置与主题
│   ├── guide/            # 指南页面
│   ├── api/              # API 文档，一个函数一个文件
│   │   ├── index.md      # 函数列表页
│   │   └── <函数名>.md   # 每个函数的文档页
│   ├── public/           # 站点静态资源（logo.svg）
│   └── index.md          # 首页
├── playground/           # uni-app 演示项目，通过 workspace 依赖引用当前源码
├── src/
│   ├── exports.ts        # 桶文件，按字母序导出全部函数
│   ├── index.ts          # 再导出 exports.ts，另加 uniuseAutoImports 和相关类型
│   ├── types.ts          # 公共类型
│   ├── uni-task.ts       # 请求、下载和上传共用的状态机
│   ├── uni-app-x.ts      # uni-app-x 新增且 @dcloudio/types 未声明的字段
│   ├── utils.ts          # 内部工具函数，不对外导出
│   └── <函数名>/
│       └── index.ts      # 实现
├── test/
│   ├── <函数名>.test.ts  # 测试，只有部分函数有
│   ├── setup.ts          # 把 uni-h5 的 uni 对象挂到全局
│   ├── mount.ts          # 挂载组件的测试辅助函数
│   └── env.d.ts          # 只给测试用的模块声明
├── pnpm-workspace.yaml   # workspace 成员与 catalog（依赖版本都写在这里）
├── tsdown.config.ts      # 构建配置
├── vitest.config.ts      # 测试配置
└── package.json
```

## 本地开发

```shell
git clone https://github.com/uni-helper/uni-use.git
cd uni-use
corepack enable
pnpm install
```

仓库没有 Git hooks。改完代码后手动运行下面的命令。

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 用 tsdown 监听源码。改动后自动重新构建 |
| `pnpm build` | 完整构建到 `dist/`（ESM + CJS + 类型声明）。目标 `ES2017` |
| `pnpm test` | 运行 vitest。默认进入监听模式 |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | `eslint .`。只报告，不修改 |
| `pnpm lint:fix` | 同上，并自动修复 |
| `pnpm docs:dev` | 本地启动文档站（转给 `docs` 包） |
| `pnpm docs:build` | 构建文档站到 `docs/.vitepress/dist` |
| `pnpm build:h5` | 构建 demo 的 H5 产物 |
| `pnpm build:mp-weixin` | 构建 demo 的微信小程序产物 |
| `pnpm release` | 维护者用：bumpp 交互式修改版本号 |

演示项目在 `playground/`。用子目录脚本运行：

```shell
pnpm -C playground dev:h5         # H5
pnpm -C playground dev:mp-weixin  # 微信小程序。其它平台见 playground/package.json
```

## 依赖管理

所有依赖版本写在 `pnpm-workspace.yaml` 的 `catalog` 里。根目录、`docs` 和 `playground` 的 `package.json` 只写 `"catalog:"`。升级时修改 catalog，然后运行 `pnpm install`。

`@dcloudio/*` 是一组快照。`vue` 和 `vite` 跟着快照走。不要单独升级其中一个。

## 测试与检查

提交前至少运行下面六条。它们和 CI 一致：

```shell
pnpm build
pnpm build:mp-weixin
pnpm build:h5
pnpm lint
pnpm test
pnpm typecheck
```

### 测试说明

- 环境是 jsdom。`test/setup.ts` 从 `@dcloudio/uni-h5` 取 `uni` 挂到全局，并把 `UNI_PLATFORM` 固定为 `h5`。测试里直接调用 `uni.*`。
- 每个用例开始前清空 `document.body` 和 `document.head`。
- `@uni-helper/uni-use` 被 alias 到 `src/index.ts`。测试运行源码，不需要先构建。
- `vitest.config.ts` 把 `vue` 指到 `@dcloudio/uni-h5-vue`。uni-app 运行时从 vue 取 `injectHook` 等导出，只有那套 Vue 才有这些导出。
- `@dcloudio/uni-app` 也要内联。否则它拿到另一个 Vue 实例，`watch` 不触发，`useStorage` 这类用例会静默失败。
- 只跑单个文件：`pnpm exec vitest run test/useRequest.test.ts`。加 `--watch` 进入监听模式。
- CI 运行 `build`、`build:mp-weixin`、`build:h5`、`lint`、`test` 和 `typecheck`。矩阵是 ubuntu、macos、windows 和 Node 22、24、26。

## 代码风格

格式化和 lint 交给 `@uni-helper/eslint-config`。默认风格不带分号。改完代码运行一次 `pnpm lint:fix`。它会直接修改文件。不要手动调整缩进或分号。

注释和文档使用中文。行文按 ASD-STE100：短句、主动语态、一个句子表达一个意思。

## 提交规范

1. Fork 仓库。基于 `main` 开分支：`feat/xxx`、`fix/xxx`、`docs/xxx`。
2. 提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)。仓库没有 commitlint 钩子。格式靠自觉。发布说明从 `feat`、`fix`、`docs`、`perf` 提取。前缀写错的提交不会出现在 Release 里。
3. 推送分支，开 PR。

常用 type：`feat`（新函数）、`fix`、`docs`、`refactor`、`perf`、`build`、`ci`、`chore`。示例：

```text
feat: 新增 useVisible
fix: 修复 useRequest 的 url 不支持 ref
docs: 补充 useStorage 的示例
```

## Pull Request 指南

- 一个 PR 只做一件事，方便 review。顺带的重构单独开 PR。
- 新增函数要同步四个位置。缺少一处，文档和产物就对不上：
  1. 在 `src/<函数名>/index.ts` 写实现。
  2. 在 `docs/api/<函数名>.md` 写文档。格式参照其它函数。
  3. 在 `src/exports.ts` 按字母序加 `export * from './<函数名>';`。
  4. 在 `docs/api/index.md` 的函数列表按字母序补一行。
- 测试放在 `test/<函数名>.test.ts`。行为有变化的修复，请带上能复现问题的测试。
- 等 CI 通过后再等 review。

## 发布说明

以下流程面向维护者。贡献者不需要执行。

- 运行 `pnpm release`。它用 bumpp 交互式修改 `package.json` 的版本号。
- 推送 `main` 后，[release.yml](https://github.com/uni-helper/uni-use/blob/main/.github/workflows/release.yml) 读取 `package.json` 的版本号。如果这个版本还没有 tag，workflow 会打 tag 并推送，然后发布到 npm、生成 GitHub Release。
- 版本号没变就推送 `main` 时，workflow 检测到 tag 已存在，不会再次发布。
- `CHANGELOG.md` 不自动生成。改版本号时请同时补一节。

## 行为准则

参与本项目即表示同意遵守 [uni-helper 行为准则](https://github.com/uni-helper/.github/blob/main/CODE_OF_CONDUCT.md)。

对指南有疑问，或不确定某个改法是否可行，请开 [Issue](https://github.com/uni-helper/uni-use/issues) 询问。
