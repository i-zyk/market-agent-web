# 项目概览：market-agent-web

项目由 [Better-T-Stack](https://better-t-stack.dev) 生成，生成参数记录在 `bts.jsonc`。这是一个 pnpm + Turborepo 的 monorepo，前后端分离，通过 tRPC 共享端到端类型。

## 目录结构

```text
market-agent-web/
├── apps/
│   ├── web/                  # 前端：Next.js 16（App Router），端口 3001
│   │   └── src/
│   │       ├── app/          # 路由：/（首页）、/login、/dashboard
│   │       ├── components/   # 应用组件：header、providers、登录/注册表单、user-menu 等
│   │       ├── lib/auth-client.ts  # Better Auth React 客户端
│   │       ├── utils/trpc.ts       # tRPC 客户端 + React Query 的 QueryClient
│   │       └── env.ts        # varlock 生成，勿手改
│   ├── server/               # 后端：Hono on Node，端口 3000
│   │   └── src/
│   │       ├── index.ts      # 入口：CORS、/api/auth/*、/trpc/*、健康检查 /
│   │       ├── services.ts   # 创建 db（Prisma）和 auth（Better Auth）单例
│   │       ├── context.ts    # 为每个 tRPC 请求读取 session，组装 Context
│   │       ├── env.server.ts # 加载 varlock 并导出 ENV
│   │       └── env.ts        # varlock 生成，勿手改
│   └── fumadocs/             # 文档站：Fumadocs + Next.js，端口 4000，与业务无耦合
│       ├── content/docs/     # MDX 文档内容
│       └── src/app/          # docs 页面、搜索 API、llms.txt、OG 图
├── packages/
│   ├── api/                  # tRPC：initTRPC、publicProcedure、protectedProcedure、appRouter
│   │   └── src/routers/index.ts   # 所有路由汇总，导出 AppRouter 类型
│   ├── auth/                 # createAuth(env, db)：Better Auth 配置，导出 Session 类型
│   ├── db/                   # Prisma 7 + PostgreSQL（@prisma/adapter-pg）
│   │   ├── prisma/schema/    # 多文件 schema：schema.prisma（generator/datasource）、auth.prisma
│   │   ├── prisma/generated/ # prisma generate 输出，已 gitignore
│   │   └── src/index.ts      # createPrismaClient(env)，导出 Database 类型
│   ├── ui/                   # 共享 shadcn/ui 组件（基于 @base-ui/react）与全局样式
│   └── config/               # 共享 tsconfig.base.json
├── turbo.json                # 任务编排：dev/build/check-types/db:*
├── pnpm-workspace.yaml       # workspace + catalog（统一依赖版本）
├── biome.json                # Biome / Ultracite 规则
└── .mcp.json                 # MCP：better-t-stack、context7、shadcn、next-devtools、better-auth
```

## 技术栈

| 层 | 技术 |
|---|---|
| Monorepo | pnpm workspace（catalog 管理共享版本）、Turborepo |
| 语言 | TypeScript 6，ESM |
| 前端 | Next.js 16（Turbopack、`typedRoutes`、React Compiler）、React 19 |
| 数据请求 | tRPC 11 + `@trpc/tanstack-react-query` + TanStack Query 5 |
| 表单 | TanStack Form、Zod 4 |
| UI | Tailwind CSS 4、shadcn/ui（`@base-ui/react`）、lucide-react、next-themes、sonner |
| 后端 | Hono 5、`@hono/node-server`、`@hono/trpc-server`；开发用 tsx watch，构建用 tsdown |
| 认证 | Better Auth（邮箱 + 密码），Prisma adapter |
| 数据库 | PostgreSQL、Prisma 7（`prisma-client` generator，ESM 输出） |
| 环境变量 | varlock（各应用的 `.env.schema` 校验并生成类型化 `env.ts`） |
| 文档 | Fumadocs（MDX） |
| 代码质量 | Biome + Ultracite |

## 架构与数据流

```text
浏览器 ──► apps/web (Next.js :3001)
              │  tRPC httpBatchLink → {NEXT_PUBLIC_SERVER_URL}/trpc   (credentials: include)
              │  Better Auth client → {NEXT_PUBLIC_SERVER_URL}/api/auth/*
              ▼
          apps/server (Hono :3000)
              ├─ /api/auth/*  → auth.handler（Better Auth）
              ├─ /trpc/*      → appRouter（packages/api），createContext 注入 { db, session }
              └─ /            → "OK"
              ▼
          packages/db (PrismaClient) ──► PostgreSQL
```

- **依赖方向**：`apps/web → packages/api（只引类型 AppRouter）、packages/ui`；`apps/server → packages/api、auth、db`；`api → auth、db`；`auth → db`。packages 之间不能反向依赖。
- **依赖注入**：`packages/db`、`packages/auth` 不直接读环境变量，而是导出工厂函数（`createPrismaClient(env)`、`createAuth(env, db)`），由 `apps/server/src/services.ts` 传入 `ENV` 来创建实例。
- **鉴权**：session 存在 cookie 里（`sameSite: none`、`secure`、`httpOnly`），跨域时信任 `CORS_ORIGIN`。需要登录的接口用 `protectedProcedure`，没有 session 时抛 `UNAUTHORIZED`。
- **服务端页面鉴权**：`app/dashboard/page.tsx` 是 Server Component，它带上请求头调用 `authClient.getSession`，未登录就 `redirect("/login")`。
- **错误提示**：`QueryCache.onError` 统一用 sonner 弹出 toast，并带重试按钮。
- **packages 不需要构建**：`exports` 直接指向 `src/*.ts` 源码；server 构建时由 tsdown 把 `@market-agent-web/*` 一起打包进去。

## 常见改动

- **新增 API**：在 `packages/api/src/routers/` 下新建 router，在 `routers/index.ts` 的 `appRouter` 里注册。前端用 `useTRPC()` 加 `useQuery` / `useMutation` 调用，类型自动同步。
- **改数据模型**：在 `packages/db/prisma/schema/` 下新增或修改 `.prisma` 文件，然后跑 `pnpm db:generate`，再跑 `pnpm db:push`（原型阶段）或 `pnpm db:migrate`。
- **改认证配置**：修改 `packages/auth/src/index.ts`。如果影响表结构，跑 `pnpm auth:generate` 重新生成 `auth.prisma`。
- **新增环境变量**：修改对应应用的 `.env.schema`，然后跑 `pnpm env:generate`。`packages/db/.env.schema` 从 `apps/server` 导入变量。代码里用生成的 `ENV`，不要直接读 `process.env`（web 的 `NEXT_PUBLIC_*` 除外）。如果变量影响 Turbo 缓存，记得加进 `turbo.json` 的 `globalEnv`。
- **共享组件**：在项目根目录运行 `npx shadcn@latest add <组件> -c packages/ui`，引用方式是 `@market-agent-web/ui/components/<name>`。只在单个应用里用的组件放在 `apps/web/src/components/`。

## 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm install` | 安装依赖；postinstall 会自动跑 varlock codegen |
| `pnpm db:generate` | 生成 Prisma client。首次启动前、改 schema 后都要跑，否则 server 启动报 `ERR_MODULE_NOT_FOUND` |
| `pnpm db:push` / `db:migrate` / `db:studio` | 同步表结构 / 创建迁移 / 打开数据库 GUI |
| `pnpm dev` | 启动全部应用（web 3001、server 3000、fumadocs 4000） |
| `pnpm dev:web` / `pnpm dev:server` | 只启动单个应用 |
| `pnpm build` / `pnpm check-types` | 构建 / 类型检查 |
| `pnpm check` / `pnpm fix` | Ultracite 检查 / 自动修复 |

## 注意事项

- `apps/*/src/env.ts`、`packages/db/src/env.ts` 和 `packages/db/prisma/generated/` 都是自动生成的，不要手改。
- Next.js 16 和 Fumadocs 的 API 可能和训练数据不一样，写代码前先看 `apps/web/AGENTS.md`、`apps/fumadocs/AGENTS.md` 里列的文档。
- `.env` 文件里有密钥，不要提交。要提交的是 `.env.schema`。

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
