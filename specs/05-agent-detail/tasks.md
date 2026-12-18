# R05 Agent 详情 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [ ] 1. 通用组件与格式化
  - 说明：`components/copy-button.tsx`（从 user-menu 抽出并让 user-menu 复用）、`components/not-found-state.tsx`、`app/not-found.tsx`、`lib/format.ts` 增加 `formatDate`
  - 对应验收标准：R05-AC1、R05-AC6
- [ ] 2. 详情页面
  - 说明：`app/agents/[agentId]/page.tsx`、`agent-detail-view.tsx`（全部公开字段、Unlisted 标注、`<title>`、骨架、404、错误 + Retry）、`agent-detail-skeleton.tsx`；确认不渲染 endpoint
  - 对应验收标准：R05-AC1、R05-AC2、R05-AC6、R05-AC7、R05-AC8
- [ ] 3. USE FREE 按钮
  - 说明：`use-free-button.tsx`（requireAuth、mutation、Added 状态、失败恢复、缓存更新）；登录状态变化时重新获取详情
  - 对应验收标准：R05-AC3、R05-AC4、R05-AC7
- [ ] 4. Edit 入口
  - 说明：`ownedByMe` 时显示链接到 `/agents/[agentId]/edit`
  - 对应验收标准：R05-AC5
- [ ] 5. 编写测试
  - 说明：`formatDate` 单元测试；`AgentDetailView` 组件测试（基于 MSW：渲染全部字段且 DOM 中不含 endpoint 字符串；付费 Agent 无 USE FREE；`usedByMe=true` 时显示禁用的 Added；`ownedByMe=true` 显示 Edit 且 href 正确、否则不显示；404 显示 NotFoundState；500 显示 Retry）；`UseFreeButton` 测试（已登录点击后调用 PUT 并变为 Added；未登录点击打开模拟登录对话框（用 `MockAuthProvider`），确认后发出 PUT；PUT 409 时按钮恢复并 toast；PUT 成功时若有正在进行的详情重新获取（如登录后 invalidate），按钮仍保持 Added；连续点击只发一次请求）；mock handler 测试（PUT 两次后在用列表只有一条）；端到端：未登录打开免费 Agent → 点击 USE FREE → 模拟登录（mock 模式，Continue as test user）→ 显示 Added → 个人中心可见（R09 完成后补充）；375px 宽度布局与键盘操作
  - 对应验收标准：R05-AC1 ~ R05-AC8
- [ ] 6. 自测并对照 requirements.md 逐条验收
