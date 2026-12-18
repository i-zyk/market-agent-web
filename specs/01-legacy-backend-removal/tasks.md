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
- [ ] 3. 收敛根配置
  - [ ] 3.1 根 `package.json`：删 `dev:server`、`db:*`、`auth:generate`；`env:generate`、`postinstall` 只跑 `apps/web`
  - [ ] 3.2 `pnpm-workspace.yaml`：catalog 删 `@trpc/*`、`better-auth`；`allowBuilds` 删 Prisma 相关项
  - [ ] 3.3 `turbo.json`：删 `db:*` 任务；`globalEnv` 删旧变量、加三个新变量
  - [ ] 3.4 运行 `pnpm install` 更新 lockfile
  - 对应验收标准：R01-AC1、R01-AC3、R01-AC4
- [ ] 4. 替换环境变量
  - 说明：改写 `apps/web/.env.schema`（`NEXT_PUBLIC_PRIVY_APP_ID` 标 `@optional`、值留空），运行 `pnpm env:generate` 重新生成 `apps/web/src/env.ts`；本地 `.env` 同步（不提交）
  - 对应验收标准：R01-AC5
- [ ] 5. 修复 Biome 嵌套根配置
  - 说明：在 `apps/fumadocs/biome.json` 加 `"root": false`（已确认），使 `pnpm check` 可运行；运行 `pnpm fix` 修复剩余格式问题
  - 对应验收标准：R01-AC6
- [ ] 6. 更新文档
  - 说明：AGENTS.md 删「迁移状态」、更新「常用命令」中 `pnpm dev` 说明；README.md 改写为当前架构（去掉 Hono、tRPC、Prisma、Better Auth、数据库初始化）
  - 对应验收标准：R01-AC8
- [ ] 7. 验证：命令与引用检查
  - 说明：依次运行 `pnpm install`、`pnpm check-types`、`pnpm build`、`pnpm check` 全部通过；`rg` 搜索 R01-AC2 列出的关键字在 `apps/`、`packages/` 下无结果；`pnpm dev` 只启动 web 与 fumadocs；访问 `http://localhost:3001/` 正常渲染且控制台无报错
  - 对应验收标准：R01-AC1 ~ R01-AC8
- [ ] 8. 自测并对照 requirements.md 逐条验收
- CR（2026-12-18）：Codex 提出 9 条，采纳 9 条；不采纳：无（审查对象为本提交点全部未提交改动，9 条均落在 specs 02/03/05/07 的需求与设计文档上）。第 9 条（tasks.md）当场修复；第 1～8 条涉及 requirements/design，经用户确认后按拟定方案修改（第 5 条选 A：`/categories` 为不分页的例外），对应测试说明同步更新。
- CR（2026-12-18）：Codex 提出 2 条，采纳 2 条；不采纳：无。P1（根 `env:generate`、`postinstall` 仍对已删除的 `apps/server`、`packages/db` 跑 varlock，正常 `pnpm install` 会失败）：提前完成任务 3.1 中「`env:generate`、`postinstall` 只跑 `apps/web`」这部分（3.1 其余脚本清理仍留给任务 3，未打勾）；P2（旧目录残留的 `.env.production` 等不再被忽略）：根 `.gitignore` 增加 `/apps/server/.env*`、`/packages/{api,auth,db}/.env*` 四条按路径忽略规则。
