# R01 移除旧后端 - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 本仓库只做前端，不写任何后端业务逻辑；与 `market-server` 只通过 OpenAPI 连接（AGENTS.md「仓库划分」）
- 待移除项：`apps/server`、`packages/api`、`packages/auth`、`packages/db`，以及 `apps/web` 里的 `utils/trpc.ts`、`lib/auth-client.ts`、`/login`、`/dashboard` 和注册/登录表单；新代码不再引用它们；迁移完成后删除「迁移状态」一节（AGENTS.md「迁移状态」）
- 目标目录只保留 `apps/web`、`apps/fumadocs`、`packages/api-client`、`packages/ui`、`packages/config`（AGENTS.md「目录结构（目标）」）
- 环境变量：`NEXT_PUBLIC_API_URL`、`NEXT_PUBLIC_API_MOCK`、`NEXT_PUBLIC_PRIVY_APP_ID`；新增变量改 `apps/web/.env.schema` 后跑 `pnpm env:generate`；影响 Turbo 缓存的变量加进 `turbo.json` 的 `globalEnv`（AGENTS.md「环境变量（apps/web）」）
- `apps/*/src/env.ts` 是生成文件，不手改；`.env` 不提交，提交 `.env.schema`（AGENTS.md「注意事项」）
- 依赖版本通过 pnpm catalog 统一管理（AGENTS.md「技术栈」Monorepo 行）
- 命令：`pnpm check-types`、`pnpm build`、`pnpm check`、`pnpm fix`（AGENTS.md「常用命令」）
- 代码规范遵守 Ultracite（AGENTS.md「Ultracite 代码规范」）

## 方案概述

纯删除 + 配置收敛，分四步：

1. 删除旧 workspace 包和 `apps/server`。
2. 清理 `apps/web` 中所有对旧包的引用：`providers.tsx` 去掉 `TRPCProvider`，暂时保留 `QueryClientProvider`（`QueryClient` 的创建移到 `apps/web/src/lib/query-client.ts`，沿用现有 `QueryCache.onError` + sonner 的写法，R02 再完善）；`header.tsx` 去掉 `UserMenu` 和 `/dashboard` 链接；首页改为不请求接口的简单占位。
3. 收敛根配置：`package.json` 脚本、`pnpm-workspace.yaml` catalog / allowBuilds、`turbo.json` 任务与 `globalEnv`、`apps/web/package.json` 依赖、`apps/web/tsconfig.json`。
4. 环境变量换成 AGENTS.md 规定的三个；修复 `apps/fumadocs/biome.json` 使 `pnpm check` 可运行；更新 AGENTS.md 与 README.md。

## 涉及模块 / 文件

删除：

- `apps/server/`、`packages/api/`、`packages/auth/`、`packages/db/`
- `apps/web/src/utils/trpc.ts`、`apps/web/src/lib/auth-client.ts`
- `apps/web/src/app/login/`、`apps/web/src/app/dashboard/`
- `apps/web/src/components/sign-in-form.tsx`、`sign-up-form.tsx`、`user-menu.tsx`

修改：

- `apps/web/src/components/providers.tsx`、`header.tsx`、`apps/web/src/app/page.tsx`
- 新增 `apps/web/src/lib/query-client.ts`（从 `utils/trpc.ts` 搬出 `getQueryClient`）
- `apps/web/package.json`：删除 `@market-agent-web/api`、`@trpc/*`、`better-auth`
- `apps/web/.env.schema`、`apps/web/src/env.ts`（重新生成）
- 根 `package.json`、`pnpm-workspace.yaml`、`turbo.json`、`pnpm-lock.yaml`
- `apps/fumadocs/biome.json`（加 `"root": false`，已确认）
- `AGENTS.md`（删「迁移状态」、更新「常用命令」中 `pnpm dev` 说明）、`README.md`

## 数据模型

无

## 接口设计

无

## 关键流程

`.env.schema` 目标内容（varlock 装饰器沿用现有写法）：

```text
# @public @type=url
NEXT_PUBLIC_API_URL=http://localhost:8080
# @public @type=boolean
NEXT_PUBLIC_API_MOCK=false
# @public @optional
NEXT_PUBLIC_PRIVY_APP_ID=
```

`NEXT_PUBLIC_PRIVY_APP_ID` 在 R03 才会被使用；本需求只声明，值留空，由用户之后提供，不要编造任何值。已确认 mock 模式（`NEXT_PUBLIC_API_MOCK=true`）用「模拟登录」、不需要 Privy（见 R03），因此标为 `@optional`（覆盖文件级 `@defaultRequired=true`），保证没有 App ID 时 `pnpm build`、mock 模式开发与测试照常运行；真实模式缺少该值时由 R03 在界面上提示「登录未配置」。

## 异常与边界情况

- 删除包后 `pnpm install` 要重新生成 lockfile，`postinstall` 中的 varlock codegen 不能再引用已删除的目录，否则 install 失败。
- `turbo.json` 的 `globalDependencies` 里 `packages/*/.env*` 保留（无害）。
- `apps/web/.env` 是本地文件、已被 gitignore，只需开发者本地把 `NEXT_PUBLIC_SERVER_URL` 换成新变量；不提交。

## 风险与取舍

- 属于「删除功能 + 构建配置」的高风险改动，但需求文档第 5 节和 AGENTS.md「迁移状态」都已明确要求，按本设计执行。
- `apps/fumadocs/biome.json` 加 `"root": false`（已确认，见 requirements.md）。
- Biome 检查范围与规则调整（任务 5，2026-12-18 用户确认，均按建议方案）：
  1. **范围**：根 `biome.json` 的 `files.includes` 增加 `"!.agents"`、`"!.claude"`、`"!.workflow"`、`"!apps/web/src/env.ts"`。前三者是 Agent / 工作流工具目录，不属于项目代码；`env.ts` 是 varlock 生成文件，不手改。
  2. **Markdown**：增加 `"!**/*.md"`，不让 Biome 格式化 AGENTS.md、docs、specs 等 Markdown 文档。
  3. **packages/ui 的 shadcn 组件**：不手改组件代码（保持与 shadcn 上游一致，便于以后重新 `shadcn add` 覆盖），在根 `biome.json` 用 `overrides` 只对 `packages/ui/src/components/**` 关闭实际报错的规则（如 `noJsxPropsBind`、a11y 相关规则、`noLabelWithoutControl`、`noExportedImports` 等，以实际报错为准）。
  4. `apps/web` 自身的错误（`next.config.ts`、`mode-toggle.tsx` 等）在代码里修复，不放宽规则。
  - 理由：`pnpm check` 要覆盖的是项目源码；生成文件、工具目录、文档和第三方生成的组件不应阻塞检查。
  - 实现补充：`pnpm fix` 只做自动修复（格式化、import 排序 / `import type`、JSX 属性排序、Tailwind class 排序），会作用到 `packages/ui` 组件，这不算手改，组件逻辑不变；不能自动修复的规则才用上面的 `overrides` 关闭。根配置原有的 `"**"` 被 `suspicious/noBiomeFirstException` 的安全修复删除（ultracite 预设已包含 `**`），检查范围不变。`mode-toggle.tsx` 用 `useCallback` 包装三个切换主题的回调，行为不变。
- `bts.jsonc` 保留不改（已确认）。
- 不新增任何依赖。
