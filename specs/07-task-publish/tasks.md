# R07 发布任务 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 校验规则
  - 说明：`lib/date.ts`（`getLocalToday`）、`lib/validation/task-schema.ts`（`createTaskFormSchema(categories, getToday)`，取值函数每次校验时调用，见 design.md；预算正则、截止日期比较、命名常量）
  - 对应验收标准：R07-AC2、R07-AC3
  - 测试：`pnpm --filter web exec vitest run src/test/date.test.ts src/test/task-schema.test.ts`，通过（第 1 轮）
  - 测试：worktree 内根目录 `pnpm exec turbo run test check-types --force`（Web vitest 30 个文件 182 项、API 6 个文件 75 项、类型检查 5 个任务）、`pnpm check`（0 错误，警告和提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm --filter web test:e2e`（Mock 生产构建 Chromium 25 项，含 task-publish.spec.ts；为避免与其他并行 worktree 抢 3100 端口，用临时配置改到 3107 端口运行），通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 2. 匹配数量组件
  - 说明：`components/task/matching-count.tsx`（防抖、enabled 条件、role=status、0 时提示、加载与失败状态、跳过全局 toast）
  - 对应验收标准：R07-AC4
  - 测试：`pnpm --filter web exec vitest run src/test/matching-count.test.tsx`，通过（第 1 轮）
  - 测试：worktree 内根目录 `pnpm exec turbo run test check-types --force`（Web vitest 30 个文件 182 项、API 6 个文件 75 项、类型检查 5 个任务）、`pnpm check`（0 错误，警告和提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm --filter web test:e2e`（Mock 生产构建 Chromium 25 项，含 task-publish.spec.ts；为避免与其他并行 worktree 抢 3100 端口，用临时配置改到 3107 端口运行），通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 3. 任务表单与页面
  - 说明：`task-form.tsx`（复用 form-field、category-tag-field maxTags=5、预算 USDC 与说明、原生日期 min=今天、聚焦首个错误）；`app/tasks/new/page.tsx` + `create-task-page.tsx`（AuthGuard、`POST /tasks`、错误映射、跳转详情、刷新「我的任务」缓存）
  - 对应验收标准：R07-AC1、R07-AC2、R07-AC3、R07-AC5、R07-AC6、R07-AC7、R07-AC8
  - 测试：`pnpm --filter web exec vitest run src/test/create-task-page.test.tsx` + `pnpm --filter web exec playwright test e2e/task-publish.spec.ts e2e/auth-shell.spec.ts`，通过（第 1 轮）
  - 测试：worktree 内根目录 `pnpm exec turbo run test check-types --force`（Web vitest 30 个文件 182 项、API 6 个文件 75 项、类型检查 5 个任务）、`pnpm check`（0 错误，警告和提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm --filter web test:e2e`（Mock 生产构建 Chromium 25 项，含 task-publish.spec.ts；为避免与其他并行 worktree 抢 3100 端口，用临时配置改到 3107 端口运行），通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 4. 编写测试
  - 说明：`getLocalToday` 测试（固定系统时间与时区下的输出）；`createTaskFormSchema` 单元测试（标题 4/5/100/101 字；Tag 0/1/5/6 个与跨分类；描述 19/20/5000/5001；预算 `0`、`0.00`、`.5`、`1.234`、`-1`、`1e3` 非法，`0.5`、`10`、`10.25` 合法；截止日期昨天非法、今天与明天合法、空值合法）；`MatchingCount` 组件测试（未选 Tag 不请求；选择停止变化 300ms 后才请求，防抖和请求期间显示「Checking…」；请求失败只在组件内显示错误、不弹全局 toast；快速切换只以最后一次为准；N=0 显示提示；有 `role="status"`）；页面组件测试（提交成功调用 POST 且 deadline 为空时不传、跳转 `/tasks/[id]`；字段错误映射；500 toast 且内容保留；提交中按钮禁用）；mock 一致性测试（任务 Tag `[文案, 英文]` 时数量与需求 4.1 规则一致）；端到端：发布任务 → 跳转到新任务的 `/tasks/[id]`（只断言创建成功和导航到的 URL；详情页此时仍是 R03 占位，「详情页显示刚填写的信息」的断言在 R08 补上）；375px 宽度下键盘完成表单
  - 对应验收标准：R07-AC1 ~ R07-AC8
  - 说明（R08 已合入）：R08 已完成任务详情页，按 R08 tasks.md 的约定，`e2e/task-publish.spec.ts` 在「经表单发布 → 跳转 `/tasks/[id]`」后补上详情页显示标题、分类、Tag、描述、预算、截止日期的断言。mock 一致性测试放在 `src/test/matching-count.test.tsx`（Copywriting + Marketing Copy、English，按种子独立计算需求 4.1 的结果，并确认已下架的同条件 Agent 不计入）。
  - 测试：`pnpm --filter web exec vitest run src/test/date.test.ts src/test/task-schema.test.ts src/test/matching-count.test.tsx src/test/create-task-page.test.tsx` + `pnpm --filter web exec playwright test e2e/task-publish.spec.ts`，通过（第 1 轮）
  - 测试：worktree 内根目录 `pnpm exec turbo run test check-types --force`（Web vitest 30 个文件 182 项、API 6 个文件 75 项、类型检查 5 个任务）、`pnpm check`（0 错误，警告和提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm --filter web test:e2e`（Mock 生产构建 Chromium 25 项，含 task-publish.spec.ts；为避免与其他并行 worktree 抢 3100 端口，用临时配置改到 3107 端口运行），通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- [✅] 5. 自测并对照 requirements.md 逐条验收
  - 测试：对照 requirements.md 逐条验收：AC1、AC5（create-task-page 字段与说明用例）；AC2、AC3（task-schema 单元测试 + 页面失焦/提交校验与 Tag 上限、切换分类用例）；AC4（matching-count 用例 + 页面数量用例 + e2e）；AC6、AC7（页面提交、字段错误、500、提交中用例）；AC8（e2e 1440 与 375 无横向滚动、375 纯键盘完成表单），并用 Playwright 截图检查 375px / 1440px 布局，通过（第 1 轮）
  - 测试：worktree 内根目录 `pnpm exec turbo run test check-types --force`（Web vitest 30 个文件 182 项、API 6 个文件 75 项、类型检查 5 个任务）、`pnpm check`（0 错误，警告和提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm --filter web test:e2e`（Mock 生产构建 Chromium 25 项，含 task-publish.spec.ts；为避免与其他并行 worktree 抢 3100 端口，用临时配置改到 3107 端口运行），通过（第 1 轮）
  - 测试：主工作区合入后批次测试：根目录 `pnpm exec turbo run test check-types --force`（Web vitest 37 个文件 212 项、API 测试与 api-client/ui/web 类型检查，5 个任务全部成功）、`pnpm check`（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、`git diff --check`、`pnpm test:e2e`（Mock 生产构建 Chromium 28 项，含 task-publish、user-center 及 R06 agent-upload 回归），通过（第 1 轮）
- CR（2026-12-19）：Codex 对 R07+R09 提交点工作区 diff 提出 6 条，采纳 6 条；无不采纳。涉及 R07 的：会话判断改为读 `ApiAuthBridge` 维护的当前账号（`lib/auth/session-account.ts`），发起请求的组件卸载后登出或换号也能丢弃迟到的结果（覆盖发布任务）；截止日期只填一部分（`validity.badInput`）时就地报「Enter a valid date.」并阻止提交；后端字段错误只显示到提交后没改过的字段上（`keepUnchangedFieldErrors`，同时用于 R06 的 Agent 表单）。新增对应回归用例。
- 提交点回归（第 2 轮）：`pnpm check` 无错误，`pnpm exec turbo run test check-types --force` 通过 292 项（API 75、Web 217），隔离的 Mock 生产构建 `pnpm test:e2e` 通过 28 项，`git diff --check` 通过。复核 AC1–AC8，包含匹配计数、日期与字段错误、键盘发布及提交后详情显示表单数据。
