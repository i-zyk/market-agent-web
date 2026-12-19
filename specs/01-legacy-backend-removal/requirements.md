# R01 移除旧后端

> 来源：需求.md 第 5 节「非功能需求」（移除旧后端）；AGENTS.md「迁移状态」

## 背景与目标

本仓库由 Better-T-Stack 生成，带着一套 TS 后端（Hono、tRPC、Better Auth、Prisma）。按新架构，后端全部由 Go 仓库 `market-server` 负责，本仓库只做前端。先把旧后端及其在前端里的引用清理干净，后续需求才能在干净的基础上接入 OpenAPI 客户端和 Privy。

## 用户故事

- 作为前端开发者，我希望仓库里只剩前端相关的代码和配置，以便 `pnpm dev` / `pnpm build` 不再依赖数据库和旧服务，新代码也不会误用旧模块。

## 验收标准

- [✅] R01-AC1：当查看仓库目录时，`apps/server`、`packages/api`、`packages/auth`、`packages/db` 均已删除，`pnpm-lock.yaml` 中不再有这些 workspace 包。
- [✅] R01-AC2：当在 `apps/` 和 `packages/` 下搜索 `@trpc`、`better-auth`、`@market-agent-web/api"`、`@market-agent-web/auth`、`@market-agent-web/db`、`prisma`、`NEXT_PUBLIC_SERVER_URL` 时，系统应当没有任何匹配；`apps/web` 中的 `utils/trpc.ts`、`lib/auth-client.ts`、`/login`、`/dashboard`、注册/登录表单、旧 `user-menu.tsx` 均已删除。
- [✅] R01-AC3：当查看根 `package.json` 时，`dev:server`、`db:*`、`auth:generate` 脚本已删除，`env:generate` 和 `postinstall` 只对 `apps/web` 运行 varlock codegen；`pnpm-workspace.yaml` 的 catalog 中不再有 `@trpc/*`、`better-auth`，`allowBuilds` 中不再有 Prisma 相关项。
- [✅] R01-AC4：当查看 `turbo.json` 时，`db:*` 任务已删除，`globalEnv` 中不再有 `BETTER_AUTH_SECRET`、`BETTER_AUTH_URL`、`CORS_ORIGIN`、`DATABASE_URL`、`NEXT_PUBLIC_SERVER_URL`，并新增 `NEXT_PUBLIC_API_URL`、`NEXT_PUBLIC_API_MOCK`、`NEXT_PUBLIC_PRIVY_APP_ID`。
- [✅] R01-AC5：当查看 `apps/web/.env.schema` 时，应当声明 `NEXT_PUBLIC_API_URL`（URL）、`NEXT_PUBLIC_API_MOCK`（布尔，默认 `false`）、`NEXT_PUBLIC_PRIVY_APP_ID`（字符串，`@optional`，值留空，由用户之后提供），均为 `@public`；`apps/web/src/env.ts` 由 `pnpm env:generate` 重新生成。
- [✅] R01-AC6：当运行 `pnpm install`、`pnpm check-types`、`pnpm build`、`pnpm check` 时，全部成功；运行 `pnpm dev` 时只启动 `web` 和 `fumadocs`。
- [✅] R01-AC7：当打开 `http://localhost:3001/` 时，页面能正常渲染（暂为简单占位首页，不再请求 tRPC 健康检查），控制台没有报错。
- [✅] R01-AC8：当查看文档时，AGENTS.md 的「迁移状态」一节已删除、「常用命令」中 `pnpm dev` 的说明已更新；根 `README.md` 中 Hono、tRPC、Prisma、Better Auth、数据库初始化相关内容已删除或改写为当前架构。

## 不在范围内

- 接入 OpenAPI 客户端、MSW、Privy（分别在 R02、R03）。
- `apps/fumadocs` 的内容改动（除修复使 `pnpm check` 通过所需的配置外）。

## 依赖

- 无

## 已确认问题

> 以下问题已于 2026-12-18 由用户确认：全部按原暂定方案执行（「mock 模式下的登录」除外，按用户答复执行）。

- **Biome 嵌套根配置**（已确认）：当前 `apps/fumadocs/biome.json` 是一份独立的根配置，Biome 报「Found a nested root configuration」直接退出，`pnpm check` 跑不通。在 `apps/fumadocs/biome.json` 加 `"root": false` 修复，保留 fumadocs 自己的 2 空格缩进风格。
- **`bts.jsonc`**（已确认）：保留不改（只影响 `create-better-t-stack add` 命令）。
