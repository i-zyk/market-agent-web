# R05 Agent 详情 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 通用组件与格式化
  - 说明：`components/copy-button.tsx`（从 user-menu 抽出并让 user-menu 复用）、`components/not-found-state.tsx`、`app/not-found.tsx`、`lib/format.ts` 增加 `formatDate`
  - 对应验收标准：R05-AC1、R05-AC6
  - 测试：apps/web 下 pnpm test（vitest 14 个文件 47 项）、pnpm check-types、根目录 pnpm exec ultracite check apps/web/src、pnpm test:e2e（Mock 生产构建 Chromium 12 项），并用 next start 访问不存在路径确认返回 404 且显示 Page not found 和标题 Not found · Agent Market，通过（第 1 轮）
- [✅] 2. 详情页面
  - 说明：`app/agents/[agentId]/page.tsx`、`agent-detail-view.tsx`（全部公开字段、Unlisted 标注、`<title>`、骨架、404、错误 + Retry）、`agent-detail-skeleton.tsx`；确认不渲染 endpoint
  - 对应验收标准：R05-AC1、R05-AC2、R05-AC6、R05-AC7、R05-AC8
  - 测试：apps/web 下 pnpm test（vitest 14 个文件 47 项）、pnpm check-types、根目录 pnpm exec ultracite check apps/web/src，另用临时 vitest 用例（骨架→全部字段且 DOM 不含 endpoint、404 只请求 1 次即显示 Page not found 且标题为 Not found · Agent Market、500 重试后显示错误和 Retry 并恢复且标题含 Agent 名称）和 pnpm test:e2e（Mock 生产构建 Chromium 18 项：仓库内 12 项 + 临时 6 项：375/640/1024/1440px 详情字段完整、标题含名称、页面不含 endpoint、无横向滚动、复制按钮可键盘聚焦；访客看已下架 Agent 为 404 并有返回市场链接、模拟登录作者后显示 Unlisted；不存在的 id 显示 404），临时用例已删除，通过（第 1 轮）
- [✅] 3. USE FREE 按钮
  - 说明：`use-free-button.tsx`（requireAuth、mutation、Added 状态、失败恢复、缓存更新）；登录状态变化时重新获取详情
  - 对应验收标准：R05-AC3、R05-AC4、R05-AC7
  - 测试：apps/web 下 pnpm test（vitest 14 个文件 47 项）、pnpm check-types、根目录 pnpm exec ultracite check apps/web/src，另用临时 vitest 用例（MockAuthProvider + ApiAuthBridge + 详情视图：已登录连点 USE FREE 只发 1 次 PUT、变为禁用的 Added 并 toast、在用记录只有 1 条；未登录点击先弹模拟登录、登录前不发请求、Continue as test user 后自动添加并在重新获取详情后仍为 Added；已添加的 Agent 直接显示禁用的 Added；付费 Agent 无 USE FREE；PUT 409 时 toast 错误且不产生记录；PUT 500 时 toast 后端错误信息且按钮恢复可点）和 pnpm test:e2e（Mock 生产构建 Chromium 15 项：仓库内 12 项 + 临时 3 项：375/1440px 未登录用键盘按 USE FREE → 模拟登录 → 禁用的 Added + toast、刷新后仍为 Added、无横向滚动；付费 Agent 无 USE FREE），临时用例已删除，通过（第 1 轮）
- [✅] 4. Edit 入口
  - 说明：`ownedByMe` 时显示链接到 `/agents/[agentId]/edit`
  - 对应验收标准：R05-AC5
  - 测试：apps/web 下 pnpm test（vitest 14 个文件 47 项）、pnpm check-types、根目录 pnpm exec ultracite check apps/web/src，另用临时 vitest 用例（MockAuthProvider + 模拟登录令牌：作者本人看自己全部 Agent（含已下架）均显示 Edit 且 href 为 /agents/<id>/edit；已登录非作者不显示 Edit；访客看作者已上架 Agent 不显示 Edit）和 pnpm test:e2e（Mock 生产构建 Chromium 15 项：仓库内 12 项 + 临时 3 项：375/1440px 访客无 Edit → 模拟登录后显示 Edit 且 href 正确、无横向滚动、键盘 Enter 进入编辑路由显示 Edit Agent；非作者无 Edit、作者已下架 Agent 显示 Unlisted 和 Edit），临时用例已删除，通过（第 1 轮）
- [✅] 5. 编写测试
  - 说明：`formatDate` 单元测试；`AgentDetailView` 组件测试（基于 MSW：渲染全部字段且 DOM 中不含 endpoint 字符串；付费 Agent 无 USE FREE；`usedByMe=true` 时显示禁用的 Added；`ownedByMe=true` 显示 Edit 且 href 正确、否则不显示；404 显示 NotFoundState；500 显示 Retry）；`UseFreeButton` 测试（已登录点击后调用 PUT 并变为 Added；未登录点击打开模拟登录对话框（用 `MockAuthProvider`），确认后发出 PUT；PUT 409 时按钮恢复并 toast；PUT 成功时若有正在进行的详情重新获取（如登录后 invalidate），按钮仍保持 Added；连续点击只发一次请求）；mock handler 测试（PUT 两次后在用列表只有一条）；端到端：未登录打开免费 Agent → 点击 USE FREE → 模拟登录（mock 模式，Continue as test user）→ 显示 Added → 个人中心可见（R09 完成后补充）；375px 宽度布局与键盘操作
  - 对应验收标准：R05-AC1 ~ R05-AC8
  - 测试：根目录 pnpm exec turbo run test check-types --filter=web --filter=@market-agent-web/api-client --force（Web vitest 16 个文件 66 项、API 6 个文件 72 项、类型检查通过）、pnpm exec ultracite check apps/web packages/api-client（100 个文件无问题）、git diff --check、apps/web 下 pnpm test:e2e（Mock 生产构建 Chromium 15 项，含 agent-detail.spec.ts 3 项），通过（第 1 轮）
- [✅] 6. 自测并对照 requirements.md 逐条验收
  - 自测（开发阶段，与 W6 的最终验收是两次不同的运行）：Web vitest 17 个文件 70 项、API 72 项、类型检查通过。Mock 生产构建下 Chromium 共 25 项通过（仓库内 15 项 + 临时验收用例 10 项），临时用例已删除。
  - 自测发现并修复：格式非法的 ID（如 `/agents/not-a-uuid`）走 `notFound()` 时仍使用本页的静态 `metadata`，404 页标题显示为「Agent Details」。`page.tsx` 改用只看 `agentId` 格式、不取数据的 `generateMetadata`，非法 ID 时标题为「Not found · Agent Market」，design.md 同步更新。另外观察到：该 404 的 HTTP 状态码为 200（页面内容正确），不在验收标准范围内，未处理。
  - R05-AC1：Chromium 中分类名、全部 Tag 名称（与种子数据一致且顺序相同）、Free 标识、作者描述、完整钱包地址均显示；点击 Copy wallet address 后剪贴板内容等于完整地址；上架时间为 `en` medium 本地化日期并带 `datetime`；描述为 `white-space: pre-line`（保留换行另由组件测试覆盖）。
  - R05-AC2：详情接口 `GET /api/v1/agents/<id>` 的响应体不含 `endpoint` 字段名和该 Agent 的 endpoint 值，页面 HTML 也不含 endpoint。
  - R05-AC3：付费 Agent 显示 Paid、无 USE FREE。已登录时双击 USE FREE 只发出 1 次 PUT，变为禁用的 Added 并 toast。
  - R05-AC4：未登录 → 模拟登录 → 自动添加并保持 Added（仓库内 agent-detail.spec.ts 用例，刷新后仍为 Added）。种子数据中已在用的 Agent 直接显示禁用的 Added。重复 PUT 不产生重复记录由 mock handler 测试覆盖。
  - R05-AC5：访客看作者的 Agent 无 Edit；作者本人显示 Edit 且 href 为 `/agents/<id>/edit`，按 Enter 进入编辑路由；作者看他人 Agent 无 Edit。
  - R05-AC6：不存在的 UUID、格式非法的 ID、访客和非作者看他人已下架的 Agent、访客看作者已下架的 Agent，均显示 Page not found、标题 Not found · Agent Market、Back to Agent Market 链接指向 `/agents`。作者本人看自己已下架的 Agent 正常显示并标注 Unlisted。
  - R05-AC7：骨架、500 后 Retry 恢复、添加失败（409/500）按钮恢复并 toast，由 agent-detail-view 和 use-free-button 组件测试覆盖（浏览器中 MSW 由 Service Worker 响应，无法在 Playwright 中注入错误）。
  - R05-AC8：375、640、1024、1440px 下标题为「<Agent 名称> · Agent Market」，均无横向滚动；USE FREE/Added、Copy wallet address、Edit 都能获得键盘焦点，Edit 按 Enter 可进入编辑页。
  - 测试：根目录 pnpm exec turbo run test check-types --filter=web --force（Web vitest 17 个文件 70 项、类型检查通过）、pnpm exec ultracite check apps/web（79 个文件无问题）、git diff --check、apps/web 下 pnpm test:e2e（Mock 生产构建 Chromium 15 项），并用 next start（mock）确认 /agents/not-a-uuid 标题为 Not found · Agent Market、合法 UUID 标题为 Agent Details · Agent Market，通过（第 1 轮）
- CR（2026-12-19）：Codex 提出 4 条，采纳 4 条；不采纳：无。修复：PUT 进行中登出或换号时不再写入详情缓存、不再 toast（use-free-button.tsx 记录发出请求时的账号）；登录状态 ready 前详情保持骨架、不发请求（agent-detail-view.tsx）；路由层校验 agentId 为 UUID，非法时 notFound()（新增 lib/uuid.ts）；formatDate 单元测试改用本地时间构造输入，与时区无关。新增 vitest 用例：登出后才返回的 PUT 不显示 Added 和成功 toast、ready 前只显示骨架且不请求、isUuid 校验
- CR（2026-12-19，任务 6 提交点）：Codex 提出 0 条，采纳 0 条；不采纳：无（Codex 未发现问题，确认 generateMetadata 对非法 ID 只改为 Not found 标题、不影响合法 ID）
- W8（2026-12-19）：修复 USE FREE 在离开详情页并登出后仍可能写缓存和显示成功消息的问题。新增回归用例，并通过未登录点击、登录后自动添加、请求期间登出和重复点击的既有测试。
