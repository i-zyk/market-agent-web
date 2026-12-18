# R04 Agent 市场 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [ ] 1. 添加共享 UI 组件
  - 说明：shadcn CLI 添加 `badge`、`select`、`switch`、`toggle-group`、`pagination`、`collapsible` 到 `packages/ui`，核对是否引入新依赖
  - 对应验收标准：R04-AC1、R04-AC2、R04-AC3、R04-AC4、R04-AC6
- [ ] 2. Agent 卡片与骨架
  - 说明：`agent-card.tsx`（名称、分类、前 4 个 Tag + `+N`、两行描述、作者缩写地址、免费标识、整卡链接）、`agent-card-skeleton.tsx`
  - 对应验收标准：R04-AC1
- [ ] 3. URL 筛选状态
  - 说明：`parse-market-filters.ts`（纯函数，含无效值处理）、`use-market-filters.ts`（读写 URL、变化时重置页码）、`hooks/use-debounced-value.ts`
  - 对应验收标准：R04-AC5、R04-AC6、R04-AC7
- [ ] 4. 筛选区与分页
  - 说明：`market-filters.tsx`（分类单选、Tag 多选仅当前分类、切换分类清空 Tag、Free only、搜索框、窄屏收起）、`pagination-bar.tsx`
  - 对应验收标准：R04-AC2、R04-AC3、R04-AC4、R04-AC5、R04-AC6、R04-AC9
- [ ] 5. 市场页面组装
  - 说明：`app/agents/page.tsx`（服务端外壳 + metadata + Suspense）、`agent-market.tsx`（加载骨架、空状态 + Clear filters、错误 + Retry、响应式网格）
  - 对应验收标准：R04-AC1、R04-AC8、R04-AC9
- [ ] 6. 编写测试
  - 说明：`parseMarketFilters` 单元测试（默认值；有效分类与 Tag；不存在的分类被忽略；不属于分类的 Tag 被剔除；`page=0`/`page=abc` 回落 1；`free=1`）；`AgentCard` 测试（6 个 Tag 时显示 4 个 + `+2`；免费标识；链接指向详情）；`AgentMarket` 组件测试（基于 MSW：初始渲染 20 张卡与分页；选分类后只出现该分类 Tag；选两个 Tag 结果满足 AND；Free only；搜索 300ms 后更新 URL；筛选变化时 page 重置为 1；接口返回 500 时显示 Retry 且点击后重新请求；空结果显示 Clear filters）；端到端（Playwright）：带查询参数打开链接后筛选控件与结果一致、刷新后不丢失；375px 宽度无横向滚动且筛选区可展开；键盘可操作全部筛选控件；生产构建下读取 LCP 条目 < 2500ms
  - 对应验收标准：R04-AC1 ~ R04-AC10
- [ ] 7. 自测并对照 requirements.md 逐条验收
