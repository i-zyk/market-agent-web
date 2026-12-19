# R04 Agent 市场 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 添加共享 UI 组件
  - 说明：shadcn CLI 添加 `badge`、`select`、`switch`、`toggle-group`、`pagination`、`collapsible` 到 `packages/ui`，核对是否引入新依赖
  - 对应验收标准：R04-AC1、R04-AC2、R04-AC3、R04-AC4、R04-AC6
  - 测试：`pnpm check`、`pnpm exec turbo run test check-types --force`（92 项）及隔离的 Mock 生产构建 `pnpm test:e2e`（4 项回归、1 项临时组件冒烟）通过。Chromium 验证徽标、分类选择、免费开关、Tag 多选、折叠和分页链接的键盘操作。分页使用原生锚点并复用 Button 样式。新增组件复用现有依赖，`pnpm-lock.yaml` 无变更。最终分页修复后复查了 UI 类型、组件 lint 和 `git diff --check`（通过，第 3 轮）。
- [✅] 2. Agent 卡片与骨架
  - 说明：`agent-card.tsx`（名称、分类、前 4 个 Tag + `+N`、两行描述、作者缩写地址、免费标识、整卡链接）、`agent-card-skeleton.tsx`
  - 对应验收标准：R04-AC1
  - 测试：`pnpm check`、`pnpm exec turbo run test check-types --force`（94 项，含 Tag 截断、免费标识和详情链接）、`git diff --check` 通过。隔离的 Mock 生产构建 `pnpm test:e2e` 通过 6 项（4 项回归、2 项临时冒烟）。Chromium 验证 375px 下无横向滚动、描述截为两行、加载骨架可见、焦点提示、Enter 跳转和整卡点击（第 2 轮）。
- [✅] 3. URL 筛选状态
  - 说明：`parse-market-filters.ts`（纯函数，含无效值处理）、`use-market-filters.ts`（读写 URL、变化时重置页码）、`hooks/use-debounced-value.ts`
  - 对应验收标准：R04-AC5、R04-AC6、R04-AC7
  - 测试：`pnpm check`、`pnpm exec turbo run test check-types --force`（106 项，含 12 项 URL 参数解析和序列化用例）及 `git diff --check` 通过。隔离的 Mock 生产构建 `pnpm test:e2e` 通过 6 项（4 项回归、2 项临时冒烟），涵盖连续修改筛选、分页和刷新、清空搜索、浏览器后退取消未提交搜索（第 1 轮）。
- [✅] 4. 筛选区与分页
  - 说明：`market-filters.tsx`（分类单选、Tag 多选仅当前分类、切换分类清空 Tag、Free only、搜索框、窄屏收起）、`pagination-bar.tsx`
  - 对应验收标准：R04-AC2、R04-AC3、R04-AC4、R04-AC5、R04-AC6、R04-AC9
  - 测试：`pnpm check`、`pnpm exec turbo run test check-types --force`（109 项）及 `git diff --check` 通过。隔离的 Mock 生产构建 `pnpm test:e2e` 通过 6 项（4 项回归、2 项临时冒烟），验证 375px 下折叠和无横向滚动、键盘切换分类和连续多选 Tag、免费开关、搜索、桌面展开、同页分页保留筛选以及只有一页时隐藏分页（第 3 轮）。
- [✅] 5. 市场页面组装
  - 说明：`app/agents/page.tsx`（服务端外壳 + metadata + Suspense）、`agent-market.tsx`（加载骨架、空状态 + Clear filters、错误 + Retry、响应式网格）
  - 对应验收标准：R04-AC1、R04-AC8、R04-AC9
  - 测试：`pnpm check`、`pnpm exec turbo run test check-types --force`（109 项）、`git diff --check` 及隔离的 Mock 生产构建 `pnpm test:e2e`（4 项）通过。端到端专项验证见任务 6。
- [✅] 6. 编写测试
  - 说明：`parseMarketFilters` 单元测试（默认值；有效分类与 Tag；不存在的分类被忽略；不属于分类的 Tag 被剔除；`page=0`/`page=abc` 回落 1；`free=1`）；`AgentCard` 测试（6 个 Tag 时显示 4 个 + `+2`；免费标识；链接指向详情）；`AgentMarket` 组件测试（基于 MSW：初始渲染 20 张卡与分页；选分类后只出现该分类 Tag；选两个 Tag 结果满足 AND；Free only；搜索 300ms 后更新 URL；筛选变化时 page 重置为 1；接口返回 500 时显示 Retry 且点击后重新请求；空结果显示 Clear filters）；端到端（Playwright）：带查询参数打开链接后筛选控件与结果一致、刷新后不丢失；375px 宽度无横向滚动且筛选区可展开；键盘可操作全部筛选控件；生产构建下读取 LCP 条目 < 2500ms
  - 对应验收标准：R04-AC1 ~ R04-AC10
  - 测试：`pnpm check`（0 错误）、`pnpm exec turbo run test check-types --force`（114 项：API 72 项、Web 42 项，含 parseMarketFilters、AgentCard、AgentMarket 和搜索防抖用例）、`git diff --check` 及 Mock 生产构建 `pnpm test:e2e`（Chromium 8 项：市场 4 项含分享链接恢复筛选、375px 键盘筛选、分页后搜索回到第 1 页、桌面 LCP 预算；回归 4 项），通过（第 1 轮）
- [✅] 7. 自测并对照 requirements.md 逐条验收
  - 自测（开发阶段，与下方「测试」行的最终验收是两次不同的运行）：Web 单元和组件测试 42 项通过。Mock 生产构建下 Chromium 共 12 项通过（市场 4 项 + 临时验收冒烟 8 项），临时用例已删除。
  - R04-AC1：卡片字段及 4 个 Tag + `+N` 由 AgentCard 测试覆盖。Chromium 点击卡片空白处可以进入 `/agents/<id>`。
  - R04-AC2：分类单选，默认为「All」。选择 Design 后，结果只包含 Design 分类的 Agent。
  - R04-AC3：分类为「All」时不显示 Tag 组。从 Copywriting 加 Tag 切换到 Design 后，URL 中的 `tags` 被清除，界面只显示 Design 的 Tag。多 Tag AND 由组件测试和分享链接端到端用例覆盖。
  - R04-AC4：Free only 由组件测试、键盘端到端用例和分享链接端到端用例覆盖。
  - R04-AC5：300ms 防抖由 use-market-filters 测试覆盖。清空立即取消搜索，由组件测试和分页端到端用例覆盖。MSW 按名称和描述匹配，不区分大小写。
  - R04-AC6：每页 20 条。翻页后再搜索时回到第 1 页，修改筛选后 `page` 重置，由端到端用例覆盖。
  - R04-AC7：分享链接刷新后条件不变。`category=nope&tags=x&page=abc` 回落为 All、第 1 页和 20 张卡。有效分类加外部 Tag 加 `page=0` 时外部 Tag 被忽略。翻到第 2 页后，浏览器后退能回到第 1 页。
  - R04-AC8：加载显示骨架，失败时 Retry 后恢复，由组件测试覆盖。无匹配时显示「No agents match these filters.」，点击 Clear filters 后清空 `q` 和输入框，并恢复 20 张卡。超出范围的页码提供「Go to page 1」。
  - R04-AC9：375、640、1024、1440px 下分别为 1、2、3、4 列，均无横向滚动。375px 下筛选区可以收起，全部控件可用键盘操作并有可访问名称。
  - R04-AC10：Mock 生产构建，桌面 1440px 视口下 LCP < 2500ms，端到端用例通过。
  - 测试：`pnpm check`（0 错误，4 条警告均为 apps/fumadocs 既有问题）、`pnpm exec turbo run test check-types --force`（114 项：API 72 项、Web 42 项）、`git diff --check` 及 Mock 生产构建 `pnpm test:e2e`（Chromium 8 项：市场 4 项、回归 4 项），最终验收另跑 6 项临时 Chromium 验收冒烟（375/640/1024/1440px 为 1/2/3/4 列且无横向滚动、无效参数回落并整卡进入详情、无匹配后 Clear filters 恢复 20 张卡，已删除），通过（第 1 轮）

- CR（2026-12-19）：本提交点由 Codex 编写、Claude 独立审查完整工作区 diff。提出 2 条，采纳 2 条。搜索提交后保留输入框末尾空格，返回市场首页时清除旧搜索。修复后通过 108 项单元和组件测试、7 项 Chromium 验证（4 项回归、3 项临时冒烟）、类型检查和 lint。仓库新增 2 项搜索防抖回归用例。
- CR（2026-12-19）：Codex 审查完整工作区（任务 4–6），未输出结果（Reviewer failed to output a response），提出 0 条，采纳 0 条；不采纳：无。按规则未重跑审查，由 Claude 对照 requirements.md、design.md 和 AGENTS.md 复核本提交点 diff，未发现需修复的问题，交由回归测试兜底。
- CR（2026-12-19）：Codex 不可用，本次由 Claude 子 agent 代替 Codex 审查完整工作区（任务 7），提出 2 条，采纳 2 条；不采纳：无（第 2 条中「Clear filters 组件测试未断言卡片数」与实际不符，agent-market.test.tsx 已断言恢复 20 张卡，该子项不需修改）。修复：任务 7 自测行与测试行注明开发阶段与最终验收是两次运行、各自的临时冒烟数量；apps/web/e2e/agent-market.spec.ts 新增 375/640/1024/1440px 网格列数（1/2/3/4 列）且无横向滚动的 4 项用例，分页用例加入浏览器后退回到第 1 页、前进回到第 2 页的断言。市场端到端 8 项本地通过，交由回归测试兜底。
- 验收（W7b，2026-12-19）：R04-AC1～AC10 全部有运行证据，已在 requirements.md 打勾。`apps/web` 下 `vitest run` 12 个文件 42 项通过（AgentCard 卡片字段与 4 个 Tag + `+2`；AgentMarket 加载骨架、URL 筛选、空结果 Clear filters、500 后 Retry 恢复且请求 2 次；use-market-filters 300ms 防抖；parseMarketFilters 无效参数）。Mock 生产构建 `pnpm test:e2e` Chromium 18 项通过：仓库内 12 项（市场 8 项含 1/2/3/4 列无横向滚动和 LCP < 2500ms，回归 4 项），另加 6 项临时验收用例，跑完已删除：AC1 描述 `line-clamp` 为 2、已下架 Agent 搜不到、点击卡片空白处进入 `/agents/<id>`；AC2/AC3 默认 All 且不显示 Tag 组、切到 Design 后 URL 中的 `tags` 被清除且只显示 Design 的 Tag 和 Agent、Illustration + Poster 结果等于种子数据的交集（少于单个 Tag 的结果）、回到 All 后 Tag 组隐藏；AC4/AC6 在第 2 页打开 Free only 后 `page` 被去掉、卡片全部带 Free；AC5 输入后 URL 不立即更新，300ms 后 `q` 才写入，`svg FILES` 不区分大小写匹配描述，按名称也能匹配，清空后恢复 20 张卡；AC6/AC7 在第 2 页切换 Tag 后回到第 1 页，`category=nope&tags=x&page=abc` 回落为 All、第 1 页、20 张卡，有效分类加外部 Tag 加 `page=0` 时外部 Tag 被忽略；AC8 无匹配时显示 Clear filters，点击后恢复 20 张卡、搜索框清空、分类回到 All。
