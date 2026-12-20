# R09 个人中心 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 标签页框架
  - 说明：shadcn CLI 添加 `tabs`；`parse-user-center-tab.ts`；`app/me/page.tsx` + `user-center.tsx`（AuthGuard、`?tab=` 同步、激活时挂载）
  - 对应验收标准：R09-AC1、R09-AC8
  - 测试：`pnpm --filter web exec vitest run`（33 个文件、170 个用例）、`pnpm --filter web exec playwright test`（26 个用例）、`pnpm check-types`、`pnpm exec ultracite check`，通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 2. My Tasks
  - 说明：`my-tasks-tab.tsx`（状态筛选、分页、链接到详情、骨架、空状态、错误 + Retry）
  - 对应验收标准：R09-AC2、R09-AC7
  - 测试：`pnpm --filter web exec vitest run`（33 个文件、170 个用例）、`pnpm --filter web exec playwright test`（26 个用例）、`pnpm check-types`、`pnpm exec ultracite check`，通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 3. My Agents 与上下架
  - 说明：`my-agents-tab.tsx`、`agent-status-toggle.tsx`（Unlist 确认、Relist 直接执行、缓存失效、失败 toast、请求中禁用）
  - 对应验收标准：R09-AC3、R09-AC4、R09-AC7
  - 测试：`pnpm --filter web exec vitest run`（33 个文件、170 个用例）、`pnpm --filter web exec playwright test`（26 个用例）、`pnpm check-types`、`pnpm exec ultracite check`，通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 4. Agents in Use
  - 说明：`used-agents-tab.tsx`（AgentCard + Remove、Unlisted 标注、缓存失效、空状态）
  - 对应验收标准：R09-AC5、R09-AC7
  - 测试：`pnpm --filter web exec vitest run`（33 个文件、170 个用例）、`pnpm --filter web exec playwright test`（26 个用例）、`pnpm check-types`、`pnpm exec ultracite check`，通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 5. Wallet 占位
  - 说明：`wallet-tab.tsx`（三张卡片、说明文字、Coming soon、不发请求）
  - 对应验收标准：R09-AC6
  - 测试：`pnpm --filter web exec vitest run`（33 个文件、170 个用例）、`pnpm --filter web exec playwright test`（26 个用例）、`pnpm check-types`、`pnpm exec ultracite check`，通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 6. 编写测试
  - 说明：`parseUserCenterTab` 单元测试（四个有效值、无效值回落 tasks）；`UserCenter` 组件测试（`?tab=agents` 打开对应标签；切换标签更新 URL；方向键切换标签；未激活标签不发请求）；`MyTasksTab` 测试（基于 MSW：只列出当前用户的任务；按状态筛选后请求带 `status`；空状态有 Post a Task 链接）；`AgentStatusToggle` 测试（Unlist 打开确认，取消不发请求，确认后徽标变 Unlisted；Relist 直接发请求；失败时 toast 且状态不变）；`UsedAgentsTab` 测试（Remove 后从列表消失并 toast）；`WalletTab` 测试（三张卡片与 Coming soon，渲染时无网络请求）；端到端：USE FREE 添加 Agent → Agents in Use 可见 → Remove → 详情页按钮恢复 USE FREE；Unlist 自己的 Agent → 市场搜不到 → Relist 后重新出现；375px 宽度下键盘完成标签切换与各操作
  - 对应验收标准：R09-AC1 ~ R09-AC8
  - 测试：`pnpm --filter web exec vitest run`（33 个文件、170 个用例）、`pnpm --filter web exec playwright test`（26 个用例）、`pnpm check-types`、`pnpm exec ultracite check`，通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 7. 自测并对照 requirements.md 逐条验收
  - 测试：`pnpm --filter web exec vitest run`（33 个文件、170 个用例）、`pnpm --filter web exec playwright test`（26 个用例）、`pnpm check-types`、`pnpm exec ultracite check`，通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- CR（2026-12-19）：Codex 对 R07+R09 提交点工作区 diff 提出 6 条，采纳 6 条；无不采纳。涉及 R09 的：会话判断改为读 `ApiAuthBridge` 维护的当前账号，上架/下架和「在用」移除在 AuthGuard 卸载行后登出时不再写缓存；上架/下架成功后先取消市场、详情等进行中的查询再写入和重新获取，避免复用改状态前发出的请求；下架确认框标题对长名称换行（`min-w-0 wrap-anywhere`）；账户标签面板补 `focus-visible` 焦点样式（未改共享组件）。新增对应回归用例。
- 提交点回归（第 2 轮）：`pnpm check` 无错误，`pnpm exec turbo run test check-types --force` 通过 292 项（API 75、Web 217），隔离的 Mock 生产构建 `pnpm test:e2e` 通过 28 项，`git diff --check` 通过。复核 AC1–AC8，补验 768px 和 1440px 布局、任务状态选项、编辑链接、键盘切换及刷新钱包标签时无 API 请求。
