# 项目概览：market-agent-web

Web3 Agent 任务派发平台的**前端仓库**：用户发布任务，平台按行业分类和 Tag 把任务派给 Agent，用户选定最终结果后把报酬付给 Agent 作者。需求见 [docs/需求.md](docs/需求.md)。

## 仓库划分

| 仓库 | 语言和结构 | 内容 |
|---|---|---|
| `market-agent-web`（本仓库） | TypeScript，pnpm + Turborepo monorepo | React 前端、共享 UI 组件、由 OpenAPI 生成的接口客户端、文档站；后期加入智能合约 |
| `market-server` | Go，单独一个仓库 | 全部后端：HTTP 接口、Privy 鉴权、派单匹配、异步任务、链上事件同步；PostgreSQL |

两个仓库之间只通过 **OpenAPI 接口约定** 连接，本仓库不写任何后端业务逻辑。

## 目录结构（目标）

```text
market-agent-web/
├── apps/
│   ├── web/                    # 前端：Next.js 16（App Router），端口 3001
│   │   └── src/
│   │       ├── app/            # 路由：Agent 市场、Agent 详情、上传 Agent、发布任务、任务详情、个人中心
│   │       ├── components/     # 只在 web 里用的组件
│   │       ├── lib/            # Privy、接口客户端等的初始化
│   │       └── env.ts          # varlock 生成，勿手改
│   └── fumadocs/               # 文档站：Fumadocs + Next.js，端口 4000，与业务无耦合
├── packages/
│   ├── api-client/             # 由 openapi.yaml 生成：请求函数、TS 类型、TanStack Query hooks、MSW mock
│   │   └── openapi.yaml        # 接口约定的本地副本（见「接口约定」）
│   ├── ui/                     # 共享 shadcn/ui 组件（基于 @base-ui/react）与全局样式
│   └── config/                 # 共享 tsconfig.base.json
├── docs/                       # 需求文档
├── turbo.json                  # 任务编排
├── pnpm-workspace.yaml         # workspace + catalog（统一依赖版本）
├── biome.json                  # Biome / Ultracite 规则
└── .mcp.json                   # MCP：context7、shadcn、next-devtools 等
```

## 技术栈

| 层 | 技术 |
|---|---|
| Monorepo | pnpm workspace（catalog 管理共享版本）、Turborepo |
| 语言 | TypeScript 6，ESM |
| 前端 | Next.js 16（Turbopack、`typedRoutes`、React Compiler）、React 19 |
| 接口 | OpenAPI 3 约定 → **orval** 生成 `packages/api-client`（请求函数 + 类型 + TanStack Query 5 hooks） |
| Mock | **MSW**，handler 由 orval 根据 openapi.yaml 生成 |
| 登录 | **Privy**（`@privy-io/react-auth`），支持钱包和邮箱登录 |
| 链上（后期） | wagmi + viem；合约放在 `packages/contracts`（Foundry） |
| 表单 | TanStack Form、Zod 4 |
| UI | Tailwind CSS 4、shadcn/ui（`@base-ui/react`）、lucide-react、next-themes、sonner |
| 环境变量 | varlock（`apps/web/.env.schema` 校验并生成类型化 `env.ts`） |
| 文档 | Fumadocs（MDX） |
| 代码质量 | Biome + Ultracite |

## 架构与数据流

```text
浏览器 ──► apps/web (Next.js :3001)
              │  Privy 登录 → 拿到 access token
              │  packages/api-client（orval 生成的 hooks）
              │     请求头 Authorization: Bearer <Privy access token>
              ▼
          market-server（Go :8080，另一个仓库）
              │  校验 Privy token（ES256 JWT：iss=privy.io、aud=App ID、exp）
              ▼
          PostgreSQL

mock 模式：NEXT_PUBLIC_API_MOCK=true 时，MSW 在浏览器里拦截请求，不需要启动后端
```

- **前端只做展示和交互**：派单匹配、权限判断、数据校验的最终结果都以后端为准。前端表单校验只是为了体验更好，不能代替后端校验。
- **所有请求都走 `packages/api-client`**：页面和组件里不直接写 `fetch`，也不手写请求和响应的类型。
- **依赖方向**：`apps/web → packages/api-client、packages/ui`。packages 之间不能反向依赖，`packages/ui` 不依赖接口。
- **packages 不需要构建**：`exports` 直接指向 `src/` 源码。
- **错误提示**：TanStack Query 的 `QueryCache.onError` 统一用 sonner 弹出 toast，并带重试按钮。

## 接口约定（OpenAPI）

- 接口约定的源头是 `market-server` 仓库的 `api/openapi.yaml`，接口由后端维护，文档和实现在同一个 PR 里修改。
- 本仓库在 `packages/api-client/openapi.yaml` 保存一份副本，按 `market-server` 的 tag 同步，然后用 orval 重新生成代码。生成的代码不要手改。
- `market-server` 还没建好之前，先在本仓库的副本里起草接口，前端用 MSW mock 开发；后端建好后，把草稿移到 `market-server`，以后以那边为准。
- 接口字段命名用 camelCase，时间用 ISO 8601 字符串，金额用字符串表示的十进制数（避免浮点误差），列表接口统一分页参数 `page`、`pageSize`。

## 环境变量（apps/web）

| 变量 | 作用 |
|---|---|
| `NEXT_PUBLIC_API_URL` | Go 后端地址，本地为 `http://localhost:8080` |
| `NEXT_PUBLIC_API_MOCK` | `true` 时用 MSW mock，不请求后端 |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Privy 应用 ID（公开值，不是密钥） |

新增变量时修改 `apps/web/.env.schema`，然后跑 `pnpm env:generate`。代码里用生成的 `ENV`，不要直接读 `process.env`（`NEXT_PUBLIC_*` 除外）。如果变量影响 Turbo 缓存，记得加进 `turbo.json` 的 `globalEnv`。

## 常见改动

- **新页面**：在 `apps/web/src/app/` 下按路由新建，数据用 `packages/api-client` 生成的 hooks 获取。
- **接口变更**：先改 openapi.yaml（后端仓库建好后在那边改），同步到 `packages/api-client`，重新生成代码，再改页面。
- **共享组件**：在项目根目录运行 `npx shadcn@latest add <组件> -c packages/ui`，引用方式是 `@market-agent-web/ui/components/<name>`。只在 web 里用的组件放在 `apps/web/src/components/`。

## 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm install` | 安装依赖；postinstall 会自动跑 varlock codegen |
| `NEXT_PUBLIC_API_MOCK=true pnpm dev:web` | 启动 Mock 前端（3001），适用于无 Go 服务的本地开发 |
| `pnpm dev` | 启动全部应用：web（3001）和 fumadocs（4000） |
| `pnpm build` / `pnpm check-types` | 构建 / 类型检查 |
| `pnpm check` / `pnpm fix` | Ultracite 检查 / 自动修复 |
| `pnpm test` / `pnpm test:e2e` | 单元和组件测试 / Mock 生产构建的 Chromium 测试 |

## AI 代码审查

以本次提交的完整变更或整份 PR 为审查单位。开始审查时，提供需求、验收标准及已运行的测试。

| 编写情况 | 审查方式 |
|---|---|
| 全部由 Claude 编写 | 由 Codex 在独立会话审查完整 diff。 |
| 全部由 Codex 编写 | 由 Claude 在独立会话审查完整 diff。 |
| Claude 和 Codex 混合编写，或编写来源不明 | 由 Claude 或 Codex 在独立会话主审完整 diff。同一文件混改时，结合修改后的完整函数或模块，检查接口约定、状态流转、错误处理和测试是否一致。关键路径有较大改动时，由另一工具或人工复核相关部分。 |

- **审查范围。** PR 以目标分支为基准，记录所审提交。提交前审查覆盖本次计划提交的全部改动，包括新增文件。
- **审查和修复。** 审查会话只读，每条问题写明文件和行号、触发条件、影响及严重程度。由开发方修复，再运行受影响范围的测试。修复改变业务逻辑或接口时，对相关改动做定向复核。
- **合并条件。** 合并前处理可复现的正确性问题、安全问题、数据完整性风险，以及关键行为缺少验证的问题。风格建议可单独记录。
- **备用审查方式。** 指定工具不可用时，优先由人工审查，也可用同一工具在独立会话复查。记录实际审查方式。
- **审查记录。** 记录编写来源、审查者、所审版本或变更范围、阻塞问题及验证结果。

## 注意事项

- `apps/*/src/env.ts` 和 `packages/api-client` 里生成的代码都是自动生成的，不要手改。
- Next.js 16 和 Fumadocs 的 API 可能和训练数据不一样，写代码前先看 `apps/web/AGENTS.md`、`apps/fumadocs/AGENTS.md` 里列的文档。
- `.env` 文件里有密钥，不要提交。要提交的是 `.env.schema`。
- 平台不面向中国大陆用户（涉及发币）。

---

# Ultracite 代码规范

本项目使用 **Ultracite**。它是一套零配置预设，通过自动格式化和代码检查来执行严格的代码质量标准。

## 快速参考

- **格式化代码** `pnpm exec ultracite fix`
- **检查代码问题** `pnpm exec ultracite check`
- **诊断配置** `pnpm exec ultracite doctor`

Ultracite 使用 Biome 作为底层引擎，提供可靠的代码检查和格式化功能。大多数问题都可以自动修复。

---

## 核心原则

编写**具备无障碍支持、性能良好、类型安全且易于维护**的代码。优先保证代码清晰、意图明确，其次再考虑简洁。

### 类型安全与显式声明

- 在有助于理解代码时，为函数参数和返回值显式声明类型。
- 类型确实未知时，优先使用 `unknown`，避免使用 `any`。
- 对不可变值和字面量类型使用常量断言（`as const`）。
- 利用 TypeScript 的类型收窄来确定类型，避免使用类型断言。
- 将含义不明的数字提取为名称清晰的常量。

### 现代 JavaScript 和 TypeScript

- 将箭头函数赋值给 `const`，并将函数定义放在使用位置之前。
- 遍历时优先使用 `for...of`，其次再考虑 `.forEach()` 或基于索引的 `for` 循环。
- 使用可选链（`?.`）和空值合并运算符（`??`）来更安全地访问属性。
- 拼接字符串时优先使用模板字面量。
- 为对象和数组赋值时使用解构。
- 默认使用 `const`，仅在需要重新赋值时使用 `let`，禁止使用 `var`。

### 异步操作与 Promise

- 在异步函数中始终对 Promise 使用 `await`，并记得使用返回值。
- 使用 `async/await` 代替 Promise 链，提高异步代码的可读性。
- 在异步代码中使用 `try-catch` 妥善处理错误。
- 禁止将异步函数用作 Promise 的执行器。

### React 与 JSX

- 优先使用函数组件，避免使用类组件。
- 仅在顶层调用 Hook，禁止按条件调用。
- 当 Hook 依赖项检查报错时，先判断该副作用是否有必要，再确认添加依赖项是否会改变它的执行时机。
- 为遍历生成的元素设置 `key` 属性，优先使用唯一 ID，避免使用数组索引。
- 将子节点放在开始标签和结束标签之间，避免通过属性传递。
- 禁止在组件内部定义其他组件。
- JSX 有多个分支时，在 `return` 之前通过变量或辅助函数得出结果，避免串联三元表达式。

### 无障碍

- 优先使用语义化 HTML。仅在没有合适的原生元素时添加 ARIA。
- 为图片提供有意义的替代文本。
- 使用合理的标题层级。
- 为表单输入控件添加标签。
- 使用 `<button>` 或链接实现可点击交互，确保能用键盘操作。禁止给 `<div>` 添加键盘事件处理器。
- 使用 `<button>`、`<nav>` 等语义化元素，避免用带 `role` 属性的 `<div>` 模拟。

### 错误处理与调试

- 从生产代码中移除 `console.log`、`debugger` 和 `alert`。
- 抛出带有明确错误消息的 `Error` 对象，避免抛出字符串或其他值。
- 使用 `try-catch` 实际处理错误，避免只捕获错误后再原样抛出。
- 处理错误时优先提前返回，减少条件嵌套。

### 代码组织

- 让每个函数专注于一项职责，并将认知复杂度控制在合理范围内。
- 将复杂条件提取为命名清晰的布尔变量。
- 使用提前返回来减少嵌套。每个 `if` 的代码块都必须使用花括号，即使其中只有一行守卫语句。
- 在两个值之间选择时使用一个三元表达式。有三种及以上结果时，使用提前返回或查表。禁止嵌套三元表达式。
- 将相关代码放在一起，并分离不同职责。
- 避免循环导入。将共享代码移到一个独立模块，由双方导入。
- 不要在新代码中留下 `TODO` 或 `FIXME` 注释。对于已有注释，可以完成对应任务、在任务已完成时删除注释，或保留原文。禁止为了绕过代码检查而改写注释。

### 安全

- 链接使用 `target="_blank"` 时，同时添加 `rel="noopener noreferrer"`。
- 除非绝对必要，否则避免使用 `dangerouslySetInnerHTML`。
- 禁止使用 `eval()` 或直接给 `document.cookie` 赋值。
- 对用户输入进行校验和清理。

### 性能

- 避免在循环中使用展开语法更新累积值。
- 将正则表达式字面量定义在顶层，避免在循环中反复创建。带有 `g` 或 `y` 标志的正则表达式是例外，因为共享实例会在多次调用之间保留匹配位置。
- 避免在应用内部使用只负责重新导出其他模块的索引文件。包的入口文件可以这样做。
- 优先使用合适的图片组件，例如 Next.js 的 `<Image>`，避免直接使用 `<img>` 标签。

### 框架专用规范

**Next.js**

- 使用 Next.js 的 `<Image>` 组件渲染图片。
- 使用 `next/head` 或 App Router 的 Metadata API 管理 `<head>` 元素。
- 使用服务端组件异步获取数据，避免使用异步客户端组件。

**React 19+**

- 直接将 `ref` 作为 prop 传递，避免使用 `React.forwardRef`。

**Solid/Svelte/Vue/Qwik**

- 使用 `class` 和 `for` 属性，避免使用 `className` 或 `htmlFor`。

---

## 测试

- 在 `it()` 或 `test()` 块内编写断言。
- 异步测试使用 `async/await`，避免使用 `done` 回调。
- 禁止在提交的代码中使用 `.only` 或 `.skip`。
- 保持测试套件结构相对扁平，避免 `describe` 嵌套过深。

## 需要人工判断的问题

Biome 会自动发现大多数可以通过规则检查的问题。请重点关注以下方面。

1. **业务逻辑的正确性**。算法是否正确需要人工验证。
2. **命名是否清晰**。为函数、变量和类型使用能说明其用途的名称。
3. **架构设计**。关注组件结构、数据流和 API 设计。
4. **边界情况**。处理边界条件和错误状态。
5. **用户体验**。考虑无障碍、性能和易用性。
6. **文档与注释**。为复杂逻辑添加注释，同时优先让代码本身清楚表达意图。

---

Biome 会自动修复大多数格式和常见代码问题。提交前运行 `pnpm exec ultracite fix`，确保代码符合规范。

## 经验与踩坑

- [2026-12-18][R01] 子目录的 biome.json 没写 `"root": false` 会被当成嵌套根配置，导致 `pnpm check` 直接报错无法运行；子包的 biome.json 必须加 `"root": false`。
- [2026-12-18][R01] Biome 检查范围由根 biome.json 的 `files.includes` 控制，已排除 `.agents`、`.claude`、`.workflow`、`apps/web/src/env.ts`、`**/*.md`；shadcn 生成的 `packages/ui/src/components/**` 用 `overrides` 关闭报错规则，不手改组件代码，新增 shadcn 组件后若有新规则报错，加进该 override 而非改组件。
- [2026-12-18][R02] orval 默认不拼接 openapi.yaml `servers` 里的 URL；`/api/v1` 前缀直接写进每个 path，base URL 只由 `configureApiClient` 提供，这样请求路径和 MSW handler 路径一致。
- [2026-12-18][R02] orval 按 path 书写顺序生成 MSW handler，固定路径（如 `/agents/matching-count`）必须写在参数路径（`/agents/{agentId}`）之前，否则被 `:agentId` 抢先匹配；组装 handler 时也保持此顺序。
- [2026-12-18][R02] 响应 schema 不要加 `pattern`，否则 orval 生成的 faker mock 数据可能不符合；格式约束只写在请求 schema（如 `AgentInput`、`TaskInput`）里。
- [2026-12-18][R02] orval 8.54 的 fetch 客户端默认把返回值包成 `{ data, status, headers }`；`orval.config.ts` 须设 `override.fetch.includeHttpResponseReturnType: false`，配合返回裸响应体的 `customFetch` mutator；mutator 文件导出 `ErrorType`/`BodyType` 时生成 hooks 的 `TError` 才是 `ApiError`。
- [2026-12-18][R02] `customFetch` 遇到 `AbortSignal` 主动取消要原样抛 `AbortError`，不能包装成 `network_error`，否则 TanStack Query 取消查询会被当成失败弹 toast。
- [2026-12-18][R02] mock 种子数据要保证时间先后自洽（Agent 上架 < 任务创建 < 提交结果），且字段满足 `AgentInput`/`TaskInput` 约束；种子用固定 UUID 与固定时间，便于测试直接断言。
- [2026-12-18][R02] Node 25+ 有全局 `localStorage`，但未传 `--localstorage-file` 时访问会打印 ExperimentalWarning 且得到 `undefined`；用 `typeof window` 判断后再取 `window.localStorage`，Node 测试里退回纯内存。
- [2026-12-18][R02] orval 生成的 MSW handler 固定返回成功状态码，resolver 的返回值只当成功响应体；要返回 401/403/404/409 等错误，在 resolver 里 `throw HttpResponse.json(<Error>, { status })`（msw 2.x 会把抛出的 Response 直接作为响应）。
- [2026-12-18][R02] apps/web 类型检查会编译 packages 的 `src/` 源码，`apps/web/tsconfig.json` 的 `target` 须 ≥ ES2018（已改为 ES2022），否则具名捕获组报 TS1503；改 tsconfig 后删除 `apps/web/tsconfig.tsbuildinfo`，否则增量缓存仍报旧错。
- [2026-12-18][R02] `apps/web/public/mockServiceWorker.js` 用 `pnpm --filter @market-agent-web/api-client exec msw init ../../apps/web/public --no-save` 生成（不写 `msw.workerDirectory`），并在 biome.json 排除；msw 升级后需重新生成。mock 模式下 `MockGate` 在 worker 启动前不渲染子树，避免请求漏到真实后端。
- [2026-12-19][R04] Base UI Button 即使用 `render` 渲染为锚点并设置 `nativeButton={false}`，仍会添加按钮角色。需要链接语义时，用原生锚点复用 `buttonVariants`，并在浏览器测试中按 `link` 角色定位。
- [2026-12-19][R04] Next.js App Router 的同页客户端筛选可用原生 `history.replaceState` 更新 URL，再通过 `useSearchParams` 渲染。连续操作从 `window.location` 读最新值，可以避免上一轮渲染中的查询参数覆盖已更新的筛选。
- [2026-12-19][R04] Base UI `ToggleGroup` 的 `onValueChange` 基于本次渲染的选中数组。URL 驱动的多选用单项 `onPressedChange` 传递变化，由更新函数读取当前 URL 合并选中值，避免快速键盘操作覆盖其他 Tag。
- [2026-12-19][R05] Next.js 16 页面调用 `notFound()` 时，渲染的是 not-found.tsx，但 `<head>` 仍用本页的 `metadata`；页面可能 404 时用 `generateMetadata` 按参数给出「Not found」标题（不取数据），与 not-found.tsx 一致。
- [2026-12-19][R06] TanStack Form 的表级校验（`validators.onDynamic` 配 Zod schema）每次失焦或变化都会算出所有字段的错误；要做到「失焦后才显示」，渲染时用 `meta.isBlurred || submissionAttempts > 0` 判断是否显示错误，而不是看错误是否存在。
- [2026-12-19][R06] TanStack Form 用 `revalidateLogic` 时，没有字段级 validators 的字段不会跑字段级的 onServer 校验，用 `setFieldMeta` 写进 `errorMap.onServer` 的后端错误改值后也不会自动清除；来源记成 `form` 又会被任意字段的表级校验整体清掉。做法是来源记为 `field`，在 `useForm` 的 `listeners.onChange` 里只清当前字段的 onServer 错误（见 `lib/apply-field-errors.ts`）。
- [2026-12-19][R06] TanStack Form 的 `onSubmitInvalid` 回调执行时，新的 `aria-invalid` 可能还没渲染到 DOM 上；提交失败后要聚焦第一个出错字段，按字段顺序读 `form.getFieldMeta(name).errors`，再按控件 ID 聚焦，不要查询 DOM 上的 `[aria-invalid]`。
- [2026-12-19][R06] Base UI Select 在 jsdom 里可以直接用 `user.click(combobox)` 再点 `option` 来选值；`<legend>` 必须是 `<fieldset>` 的第一个子元素才能成为它的可访问名称，Tag 选择区用 fieldset + legend 取名，`disabled` 由 fieldset 统一控制。
- [2026-12-19][R06] Biome 会把 `noNoninteractiveElementInteractions` 报在 fieldset 的 `onBlur` 上，也会把 `noJsxPropsBind` 报在 render-prop 里内联的箭头函数上。做法：blur 处理器挂到内部的 ToggleGroup 组件上；输入控件包一层接收 `onValueChange` 的小组件，直接传 `field.handleChange`。
- [2026-12-19][R06] Playwright 纯键盘用例里，用 Enter 选中 Base UI Select 的选项后，要先等 listbox 隐藏、焦点回到触发按钮再按 Tab；表单依赖接口数据（如分类）时，要先等对应控件出现再开始 Tab，否则在并行或复跑时会偶发失败。
- [2026-12-19][R06] 共享 shadcn 的 `Alert` 自带 `role="alert"`。用作静态说明时，传 `role="note"` 覆盖，避免页面一渲染就被读屏打断播报。
- [2026-12-19][R08] `Task.deadline` 是不带时间的 `YYYY-MM-DD`，用 `formatDate`（`new Date(...)` 按本地时区格式化）在 UTC 以西的时区会显示成前一天；只有日期的字段用 `lib/format.ts` 的 `formatCalendarDate`（按 UTC 解析和格式化）。
- [2026-12-19][R08] `PaginationBar` 有两种模式：URL 驱动的页码传 `getPageHref`（链接），组件 state 里的页码传 `onPageChange`（按钮），二者只能传一个；按钮模式不要在 JSX 里给每个页码写内联箭头函数（Biome `noJsxPropsBind` 会报错），页码放在 `data-page` 上，共用一个处理函数。
- [2026-12-19][R08] `AgentCard` 的标题默认是 h2；放在已有 h2 标题的区域里（如任务详情的 Matched agents）时传 `headingLevel="h3"`。测试里按 `getByRole("listitem")` 数卡片会把卡片内部的 Tag 列表也算进去，应按卡片标题（heading）计数；卡片的 Tag 列表也叫 `Tags`，页面级 Tags 列表要限定范围或取 `.first()`。
- [2026-12-19][R08] `npx shadcn@latest add <组件> -c packages/ui` 遇到已存在的依赖组件（如 button.tsx）会交互询问是否覆盖，在非交互环境会卡住；用 `yes n | npx shadcn@latest add ...` 拒绝覆盖。生成的文件未按 Biome 格式化，参照 dialog.tsx 加入 biome.json 关闭格式化的 override。
- [2026-12-19][R08] mock 中新发布的任务若有匹配，会为排名前 2 的 Agent 自动生成示例结果（文字、链接各一条），任务状态因此是 `in_progress` 而不是 `matched`；断言新任务状态的测试要按此预期。
- [2026-12-19][R08] Base UI 的 `AlertDialogTrigger` / `DialogTrigger` 用 `render={<Button />}` 时，`disabled`、`aria-busy` 要传给 Trigger 本身而不是 render 的 Button；由 Trigger 打开的对话框按 Esc 或 Cancel 关闭后，焦点会自动回到触发按钮，不需要手动管理。
- [2026-12-19][R08] `next/image` 加上 `unoptimized` 后可以直接加载任意域名的远程图片，不需要配置 `images.remotePatterns`；`fill` 模式的父元素必须设置 `relative` 定位和尺寸。
- [2026-12-19][R07] `useDebouncedValue` 按引用比较值：传每次渲染都新建的对象或数组（如 `{ categoryId, tagIds }`）时，任何重渲染都会重置计时；先编成字符串 key（如分类 ID + 排序后的 Tag ID 用逗号连接）再防抖，用的时候再拆开。另外它的初始值就是传入值，挂载时已有条件会立即请求，测试「停止变化 300ms 后才请求」要从空条件开始。
- [2026-12-19][R07] 依赖「今天」的 Zod 规则（如截止日期不早于今天）不要在创建 schema 时传入日期字符串：schema 在渲染时创建，页面跨过零点后不操作直接提交会沿用旧日期；改为传取值函数（`createTaskFormSchema(categories, getLocalToday)`），每次校验时取当前日期，测试里传固定值的函数。本地日期用 `lib/date.ts` 的 `getLocalToday`，不要用 `toISOString().slice(0, 10)`（那是 UTC 日期）。
- [2026-12-19][R07] Chromium 的 `<input type="date">` 在 Playwright 里用 `fill("YYYY-MM-DD")` 填写；纯键盘用例聚焦后按英文区域的「月 日 年」顺序连续输入数字（如 `01312099`）即可得到 `2099-01-31`，在日期控件里按 Enter 会提交表单。
- [2026-12-19][R07] 上传 Agent（R06）和发布任务（R07）的表单共用：`lib/validation/common.ts`（必填与长度、分类、Tag 数量、Tag 属于所选分类）、`lib/form-errors.ts`（取第一条错误、提交失败文案、按 ID 聚焦）、`components/form/text-controls.tsx`（直接回传字符串的 TextInput / TextArea / InputGroup 版输入框）。后续表单（如 R09）直接复用，不要再从 agent-form 复制。
- [2026-12-19][R07] 并行 worktree 同时跑 `playwright test` 会争用固定的 3100 端口（`reuseExistingServer: false`，端口被占用就直接失败）。子 agent 用一个临时配置文件导入 `playwright.config.ts`，覆盖 `use.baseURL` 和 `webServer.command`/`url` 的端口，跑完删除该配置文件。
- [2026-12-19][R09] 原生锚点直接用 `className={buttonVariants({ variant: "outline" })}` 时，cva 不会合并冲突类，基础样式里的 `border-transparent` 会盖住 outline 的 `border-border`，链接按钮看不到边框（Button 组件内部包了 `cn`，所以没问题）；链接样式的按钮要写 `cn(buttonVariants(...))`。现有的 forbidden-state、not-found-state、agent-market、agent-detail-view 还没有这样改。
- [2026-12-19][R09] `PageProps` 由 Next.js 写入 `.next/types`。Web 的 `check-types` 已包含 `next typegen`，新 worktree 安装依赖后可以直接运行类型检查。
- [2026-12-19][R05] 登录后续接操作时，等 `ApiAuthBridge` 发布账号再提交。请求完成时检查根桥接器记录的账号，避免页面卸载后的响应写入其他会话的缓存。
- [2026-12-19][R08] 仅在后端确认资源归属后才请求的查询，设置 `requiresFreshOwnership`，会话切换时从缓存移除，等待新会话确认归属后再发请求。
- [2026-12-19][R09] 同一个按钮在两种状态间切换（如 Unlist ↔ Relist）时，复用同一个 `<Button>` 元素，用受控 `AlertDialog` + `AlertDialogContent finalFocus={buttonRef}` 代替 `AlertDialogTrigger`；请求进行中用 `aria-disabled` 并在处理函数里拦截，不用原生 `disabled`，否则正在聚焦的按钮会失焦、键盘用户被甩回页面开头。
- [2026-12-19][R09] 组件测试里要让 `useSearchParams` 跟随 `history.replaceState` 重新渲染：在 `vi.mock("next/navigation")` 的工厂里包装 `window.history.replaceState` 通知订阅者，`useSearchParams` 用 `useSyncExternalStore` 读 `window.location.search`（见 `test/user-center.test.tsx`）。
- [2026-12-19][R09] 组件测试用 `MockAuthProvider` + `ApiAuthBridge` 时，Provider 就绪后 `ApiAuthBridge` 会 `resetQueries` 重新请求一次；测「加载失败 + Retry」要让失败持续到点击 Retry 之前（如 `vi.fn(() => true)` 控制，点击前 `mockReturnValue(false)`），只失败一次的写法会被这次重新请求吞掉。
- [2026-12-19][R09] Base UI Tabs 的 `TabsContent` 默认不保留未激活面板（`keepMounted` 为 false），面板里的查询只在标签激活时发出；`TabsList` 的 `activateOnFocus` 默认 false（方向键只移动焦点），要「方向键即切换」需显式打开。
