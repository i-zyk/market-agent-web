# R08 任务详情 - 任务清单

> W8 回归验证了任务发布者从详情页登出时，公开详情重新加载，结果区关闭且浏览器不再请求发布者专属结果。

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 添加共享 UI 组件
  - 说明：shadcn CLI 添加 `dialog`、`alert-dialog` 到 `packages/ui`
  - 实现：`dialog` 已由 R03 添加，本次只添加 `alert-dialog`（拒绝覆盖已有的 button.tsx），并加入 biome.json 中与 dialog.tsx 相同的关闭格式化 override
  - 对应验收标准：R08-AC5、R08-AC6、R08-AC10
  - 测试：根目录 pnpm exec turbo run test check-types --force（Web vitest 21 个文件 100 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm exec ultracite check（182 个文件无错误）、git diff --check、apps/web 下 pnpm exec playwright test（Mock 生产构建 Chromium 19 项，含 task-detail.spec.ts 4 项），通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 2. 任务信息与状态徽标
  - 说明：`task-status-badge.tsx`（查表，文字 + 图标 + 颜色）、`task-info.tsx`（全部字段、无截止日期文案、预算原样显示）、`task-detail-skeleton.tsx`
  - 对应验收标准：R08-AC1、R08-AC2
  - 测试：根目录 pnpm exec turbo run test check-types --force（Web vitest 21 个文件 100 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm exec ultracite check（182 个文件无错误）、git diff --check、apps/web 下 pnpm exec playwright test（Mock 生产构建 Chromium 19 项，含 task-detail.spec.ts 4 项），通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 3. 详情页面骨架
  - 说明：`app/tasks/[taskId]/page.tsx` + `task-detail-view.tsx`（加载、404、错误 + Retry、`<title>`、按 `ownedByMe` 决定是否渲染结果区）
  - 对应验收标准：R08-AC8、R08-AC9、R08-AC10
  - 测试：根目录 pnpm exec turbo run test check-types --force（Web vitest 21 个文件 100 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm exec ultracite check（182 个文件无错误）、git diff --check、apps/web 下 pnpm exec playwright test（Mock 生产构建 Chromium 19 项，含 task-detail.spec.ts 4 项），通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 4. 匹配到的 Agent
  - 说明：`matched-agents.tsx`（复用 AgentCard 与分页、规则说明、空状态提示）
  - 对应验收标准：R08-AC3、R08-AC4
  - 测试：根目录 pnpm exec turbo run test check-types --force（Web vitest 21 个文件 100 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm exec ultracite check（182 个文件无错误）、git diff --check、apps/web 下 pnpm exec playwright test（Mock 生产构建 Chromium 19 项，含 task-detail.spec.ts 4 项），通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 5. 交付结果与选定最终结果
  - [✅] 5.1 `task-results.tsx`、`task-result-item.tsx`（文字 / 链接 / 图片查表渲染、安全链接、图片预览、空状态、最终结果高亮置顶）
  - [✅] 5.2 `select-final-button.tsx`（AlertDialog 确认、mutation、缓存更新、可用条件、409 处理）
  - [✅] 5.3 mock：新发布任务为前 2 个匹配 Agent 生成示例结果（已确认）
  - 对应验收标准：R08-AC5、R08-AC6、R08-AC7、R08-AC9
  - 测试：根目录 pnpm exec turbo run test check-types --force（Web vitest 21 个文件 100 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm exec ultracite check（182 个文件无错误）、git diff --check、apps/web 下 pnpm exec playwright test（Mock 生产构建 Chromium 19 项，含 task-detail.spec.ts 4 项），通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 6. 编写测试
  - 说明：`TaskStatusBadge` 测试（五种状态各自的文字）；`TaskResultItem` 测试（文字保留换行；链接 `target="_blank"` 且 `rel="noopener noreferrer"`；`javascript:` 链接按文本显示；图片有 alt，点击打开预览，Esc 关闭）；`TaskDetailView` 组件测试（基于 MSW：发布者看到结果区与按钮；非发布者看不到结果区且未发出 results 请求；无匹配时显示提示；404；500 显示 Retry）；`SelectFinalButton` 测试（点击打开确认，取消不发请求；确认后发 POST，任务状态变 Completed、该结果显示 Final、其他按钮禁用；409 时 toast 并重新获取；Completed/Closed 任务按钮全部禁用）；端到端：用 R07 表单发布一个新任务后，跳转到的详情页显示刚填写的标题、分类、Tag、描述、预算、截止日期（补上 R07 推迟的断言）；用种子任务完成「查看匹配 → 预览图片 → Select as Final → 状态变为 Completed」；非发布者打开同一任务只看到任务信息和匹配 Agent；375px 宽度下键盘操作对话框且焦点返回按钮
  - 对应验收标准：R08-AC1 ~ R08-AC10
  - 说明（R07 依赖）：本 feature 与 R07 并行开发，worktree 里还没有 R07 的发布表单。「发布新任务后详情页显示所填信息」的端到端用例改为在浏览器里经 MSW 调用 `POST /tasks`（与表单调用同一接口）后打开详情页断言；R07 合入后，需在 R07 的端到端用例里补上「经表单发布 → 详情页显示标题、分类、Tag、描述、预算、截止日期」的断言。
  - 测试：根目录 pnpm exec turbo run test check-types --force（Web vitest 21 个文件 100 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm exec ultracite check（182 个文件无错误）、git diff --check、apps/web 下 pnpm exec playwright test（Mock 生产构建 Chromium 19 项，含 task-detail.spec.ts 4 项），通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 7. 自测并对照 requirements.md 逐条验收
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- CR（2026-12-19）：Codex 提出 9 条（06、08 提交点合审），本 feature 相关 6 条，全部采纳：选定请求期间登出或换号时忽略迟到的响应（不写缓存、不 toast）；结果重新获取遇到 401/403 时不再显示缓存的结果；选定成功后触发按钮改用 aria-disabled 保持可聚焦，焦点回到触发按钮，请求进行中不能关闭对话框；对话框打开期间任务变为不可选时确认按钮同步禁用；匹配 Agent 和结果翻页时保留上一页数据，分页按钮不卸载、焦点不丢；端到端用例把 picsum.photos 图片换成本地 PNG，不依赖外网。不采纳：无
