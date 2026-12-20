# R06 上传与编辑 Agent - 任务清单

> W8 回归验证了重新获取编辑数据返回 401 时，隐藏缓存里的接口地址和编辑表单，提示重新登录。

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 校验规则
  - 说明：`lib/text.ts`（`countChars`）、`lib/validation/agent-schema.ts`（`createAgentFormSchema(categories)`，命名常量、顶层正则）
  - 对应验收标准：R06-AC2、R06-AC3
  - 测试：`pnpm --filter web exec vitest run src/test/text.test.ts src/test/agent-schema.test.ts`，通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 2. 通用表单组件
  - 说明：`components/form/form-field.tsx`（label、必填标识、字数、错误、aria 关联）；`components/form/category-tag-field.tsx`（分类单选、Tag 多选、上限禁用、切换清空、未选分类禁用）；shadcn 添加 `alert`；`lib/apply-field-errors.ts`
  - 对应验收标准：R06-AC1、R06-AC2、R06-AC3、R06-AC4、R06-AC7
  - 测试：`pnpm --filter web exec vitest run src/test/category-tag-field.test.tsx`，通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 3. Agent 表单
  - 说明：`agent-form.tsx`（TanStack Form、失焦校验、Tag 说明、免费开关默认关闭、提交中状态、聚焦首个错误）
  - 对应验收标准：R06-AC1 ~ R06-AC4、R06-AC10
  - 测试：`pnpm --filter web exec vitest run src/test/create-agent-page.test.tsx`，通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 4. 上传页
  - 说明：`app/agents/new/page.tsx` + `create-agent-page.tsx`（AuthGuard、默认收款地址、`POST /agents`、错误映射、成功 toast 并跳转详情、刷新相关缓存）
  - 对应验收标准：R06-AC5、R06-AC6、R06-AC7
  - 测试：`pnpm --filter web exec vitest run src/test/create-agent-page.test.tsx` + `pnpm --filter web test:e2e`（e2e/agent-upload.spec.ts），通过（第 2 轮，见任务 6）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 5. 编辑页
  - 说明：`app/agents/[agentId]/edit/page.tsx` + `edit-agent-page.tsx`（`GET /me/agents/{id}` 预填、403 无权限、404、`PATCH` 保存并跳转）；`components/forbidden-state.tsx`
  - 对应验收标准：R06-AC8、R06-AC9
  - 测试：`pnpm --filter web exec vitest run src/test/edit-agent-page.test.tsx` + `pnpm --filter web test:e2e`（e2e/agent-upload.spec.ts），通过（第 1 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 6. 编写测试
  - 说明：`countChars` 单元测试（首尾空白、中文、emoji）；`createAgentFormSchema` 单元测试（每个字段的边界：名称 1/2/50/51 字；Tag 0/1/10/11 个、跨分类 Tag；描述 19/20/2000/2001；作者描述 9/10/500/501；endpoint `http://`、`https://` 合法与非法；地址 39/40 位、非十六进制）；`CategoryTagField` 测试（切换分类清空 Tag；满 10 个后其他选项禁用；未选分类时禁用）；上传页组件测试（用 `MockAuthProvider` 登录：默认收款地址为 `MOCK_USER` 的钱包地址；失焦后显示错误且 `aria-invalid`；提交成功调用 POST 并跳转详情；后端返回 `fieldErrors` 时显示在对应字段；500 时 toast 且内容保留；提交中按钮禁用）；编辑页组件测试（预填含 endpoint；保存调用 PATCH；403 显示无权限且无 endpoint；404）；端到端：上传一个 Agent 后在市场中能搜到它；375px 宽度下可用键盘完成整个表单
  - 对应验收标准：R06-AC1 ~ R06-AC10
  - 测试：`pnpm --filter web test`（22 个文件 102 条）、`pnpm --filter web test:e2e`（19 条，另以 `--repeat-each=2~4` 复跑确认稳定）、`pnpm check`、`pnpm check-types`，通过（第 2 轮：第 1 轮 375px 纯键盘用例偶发失败，原因是测试在分类数据到达、选择框关闭归还焦点之前就按 Tab，已在用例里等待这两个状态）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- [✅] 7. 自测并对照 requirements.md 逐条验收
  - 验收自查：AC1 字段与必填标识（create-agent-page.test 第 1 条）；AC2 失焦校验与 aria 关联、字数（create-agent-page.test、agent-schema.test）；AC3 分类/Tag 联动与上限（category-tag-field.test）；AC4 Tag 说明（create-agent-page.test）；AC5 默认收款地址与免费关闭（create-agent-page.test，含钱包地址晚到）；AC6 提交中禁用、成功 toast 跳转、市场可搜到（create-agent-page.test、e2e）；AC7 字段错误映射与 500 保留内容（create-agent-page.test）；AC8 预填含 endpoint、PATCH 后详情更新（edit-agent-page.test、e2e）；AC9 403 无表单无 endpoint、404（edit-agent-page.test、e2e）；AC10 375/1440 无横向滚动、纯键盘完成表单、失败聚焦首个错误字段（e2e）。全部满足。
  - 测试：同任务 6，通过（第 2 轮）
  - 测试：W6 批次测试（06、08 合入主工作区后）根目录 pnpm exec turbo run test check-types --force（Web vitest 26 个文件 132 项、API 6 个文件 75 项、类型检查 5 个任务通过）、pnpm check（0 错误，4 条警告、2 条提示均为 apps/fumadocs 既有问题）、git diff --check、pnpm test:e2e（Mock 生产构建 Chromium 23 项，含 agent-upload.spec.ts、task-detail.spec.ts），通过（第 1 轮）
- CR（2026-12-19）：Codex 提出 9 条（06、08 提交点合审），本 feature 相关 3 条，全部采纳：上传/编辑请求期间换号时不再把含接口地址的 `/me/agents/{id}` 数据写进缓存、不跳转（新增 `hooks/use-session-check.ts`）；失焦校验留下的旧错误在值改正后按 Enter 会拦下提交，提交前先用当前值重新整表校验；「Free to use」开关显示并关联后端字段错误。不采纳：无
