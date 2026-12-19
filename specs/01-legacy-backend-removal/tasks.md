# R01 移除旧后端 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 清理 apps/web 对旧包的引用
  - 说明：新增 `apps/web/src/lib/query-client.ts`（搬出 `getQueryClient`）；`providers.tsx` 去掉 TRPC；`header.tsx` 去掉 `UserMenu` 和 `/dashboard`；`app/page.tsx` 改为不请求接口的占位首页；删除 `utils/trpc.ts`、`lib/auth-client.ts`、`app/login/`、`app/dashboard/`、`sign-in-form.tsx`、`sign-up-form.tsx`、`user-menu.tsx`；`apps/web/package.json` 删除 `@market-agent-web/api`、`@trpc/*`、`better-auth`
  - 对应验收标准：R01-AC2、R01-AC7
  - 测试：`pnpm check-types`、`pnpm build`（apps/web）+ `biome lint`（改动文件）+ `rg` 旧引用检查 + `next start` 访问 `/`=200、`/login`/`/dashboard`=404，通过（第 1 轮）
- [✅] 2. 删除旧 workspace 包
  - 说明：删除 `apps/server`、`packages/api`、`packages/auth`、`packages/db`
  - 对应验收标准：R01-AC1
  - 测试：`turbo run check-types --force`、`turbo run build --force`（web + fumadocs）+ `pnpm install --frozen-lockfile --ignore-scripts` + `rg` 检查 apps/、packages/ 与 lockfile 无已删除包的引用，通过（第 1 轮）
- [✅] 3. 收敛根配置
  - [✅] 3.1 根 `package.json`：删 `dev:server`、`db:*`、`auth:generate`；`env:generate`、`postinstall` 只跑 `apps/web`
    - 测试：`pnpm env:generate`、`pnpm run postinstall`、`pnpm install --frozen-lockfile`、`turbo run check-types --force`、`turbo run build --force`（web + fumadocs）+ `biome lint package.json`（根配置，隔离副本）+ node 校验 scripts 无 `dev:server`/`db:*`/`auth:generate`，通过（第 1 轮）
  - [✅] 3.2 `pnpm-workspace.yaml`：catalog 删 `@trpc/*`、`better-auth`；`allowBuilds` 删 Prisma 相关项
    - 测试：`pnpm install --frozen-lockfile`（含 postinstall）、`turbo run check-types build --force`（ui、web、fumadocs 4/4）+ `pnpm config get catalog` 解析通过 + `rg` 检查 pnpm-workspace.yaml、pnpm-lock.yaml 与各 package.json 无 trpc/better-auth/prisma，通过（第 1 轮）
  - [✅] 3.3 `turbo.json`：删 `db:*` 任务；`globalEnv` 删旧变量、加三个新变量
    - 测试：`turbo run check-types build --force`（ui、web、fumadocs 4/4）+ `turbo run build --dry=json` 解析 globalEnv 正确 + `biome check turbo.json`（根配置，隔离副本）+ node 校验 tasks 无 `db:*`、globalEnv 无旧变量且含三个新变量 + `rg` 检查 package.json、apps/、packages/ 无 `db:` 引用，通过（第 1 轮）
  - [✅] 3.4 运行 `pnpm install` 更新 lockfile
    - 测试：`pnpm install --frozen-lockfile`、`pnpm install`（Already up to date，lockfile 无变化）、`pnpm run postinstall`、`turbo run check-types build --force`（ui、web、fumadocs 4/4）+ 校验 lockfile importers 与 workspace 一致（.、apps/fumadocs、apps/web、packages/config、packages/ui）、catalogs 无 trpc/better-auth + `rg` 检查 pnpm-lock.yaml 无 trpc/better-auth/prisma/@market-agent-web/{api,auth,db}，通过（第 1 轮）
  - 对应验收标准：R01-AC1、R01-AC3、R01-AC4
- [✅] 4. 替换环境变量
  - 说明：改写 `apps/web/.env.schema`（`NEXT_PUBLIC_PRIVY_APP_ID` 标 `@optional`、值留空），运行 `pnpm env:generate` 重新生成 `apps/web/src/env.ts`；本地 `.env` 同步（不提交）
  - 对应验收标准：R01-AC5
  - 测试：`pnpm env:generate`（env.ts 含 `NEXT_PUBLIC_API_URL: string`、`NEXT_PUBLIC_API_MOCK: boolean`、`NEXT_PUBLIC_PRIVY_APP_ID?: string`）、`varlock load`（默认通过；非法 URL / 非法布尔值报错；PRIVY 留空或有值、NODE_ENV=production 均通过）、`turbo run check-types build --force`（ui、web、fumadocs 4/4）+ `rg` 检查 apps/、packages/、turbo.json、package.json 无 `NEXT_PUBLIC_SERVER_URL`/`BETTER_AUTH`/`CORS_ORIGIN`/`DATABASE_URL`，本地 `.env` 已同步，通过（第 1 轮）
- [✅] 5. 修复 Biome 嵌套根配置
  - 说明：在 `apps/fumadocs/biome.json` 加 `"root": false`（已确认），使 `pnpm check` 可运行；运行 `pnpm fix` 修复剩余格式问题；根 `biome.json` 的 `files.includes` 排除 `.agents`、`.claude`、`.workflow`、`apps/web/src/env.ts`、`**/*.md`，并用 `overrides` 只对 `packages/ui/src/components/**` 关闭 shadcn 组件实际报错的规则；`apps/web` 的 `next.config.ts`（import 顺序）、`mode-toggle.tsx`（JSX 内联函数）在代码里修复（见 design.md「风险与取舍」，2026-12-18 已确认）
  - 对应验收标准：R01-AC6
  - 测试：`pnpm check`（ultracite check，72 个文件，0 错误，退出码 0；仅 apps/fumadocs 既有 4 条 warning、2 条 info）、`turbo run check-types build --force`（ui、web、fumadocs 4/4）+ biome 检查范围核对（含 apps/web、packages/ui、apps/fumadocs，不含 .claude/.workflow/env.ts/根 Markdown）+ `next start` 冒烟 `/`=200（含 Toggle theme）、`/login`/`/dashboard`=404，通过（第 1 轮）
- [ ] 6. 更新文档
  - 说明：AGENTS.md 删「迁移状态」、更新「常用命令」中 `pnpm dev` 说明；README.md 改写为当前架构（去掉 Hono、tRPC、Prisma、Better Auth、数据库初始化）
  - 对应验收标准：R01-AC8
- [ ] 7. 验证：命令与引用检查
  - 说明：依次运行 `pnpm install`、`pnpm check-types`、`pnpm build`、`pnpm check` 全部通过；`rg` 搜索 R01-AC2 列出的关键字在 `apps/`、`packages/` 下无结果；`pnpm dev` 只启动 web 与 fumadocs；访问 `http://localhost:3001/` 正常渲染且控制台无报错
  - 对应验收标准：R01-AC1 ~ R01-AC8
- [ ] 8. 自测并对照 requirements.md 逐条验收
- CR（2026-12-18）：Codex 提出 9 条，采纳 9 条；不采纳：无（审查对象为本提交点全部未提交改动，9 条均落在 specs 02/03/05/07 的需求与设计文档上）。第 9 条（tasks.md）当场修复；第 1～8 条涉及 requirements/design，经用户确认后按拟定方案修改（第 5 条选 A：`/categories` 为不分页的例外），对应测试说明同步更新。
- CR（2026-12-18）：Codex 提出 2 条，采纳 2 条；不采纳：无。P1（根 `env:generate`、`postinstall` 仍对已删除的 `apps/server`、`packages/db` 跑 varlock，正常 `pnpm install` 会失败）：提前完成任务 3.1 中「`env:generate`、`postinstall` 只跑 `apps/web`」这部分（3.1 其余脚本清理仍留给任务 3，未打勾）；P2（旧目录残留的 `.env.production` 等不再被忽略）：根 `.gitignore` 增加 `/apps/server/.env*`、`/packages/{api,auth,db}/.env*` 四条按路径忽略规则。
- CR（2026-12-18）：Codex 提出 1 条，采纳 1 条；不采纳：无。P2（`apps/fumadocs/biome.json` 的 `files.includes` 覆盖了根配置的 Markdown 排除，`apps/fumadocs/AGENTS.md`、`README.md` 仍被 Biome 检查）：在 Fumadocs 配置的 `files.includes` 补上 `"!**/*.md"`，与 design.md「风险与取舍」第 2 点一致；`pnpm check` 检查文件数 72→70，0 错误。
