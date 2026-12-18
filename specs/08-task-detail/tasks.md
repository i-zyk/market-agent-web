# R08 任务详情 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [ ] 1. 添加共享 UI 组件
  - 说明：shadcn CLI 添加 `dialog`、`alert-dialog` 到 `packages/ui`
  - 对应验收标准：R08-AC5、R08-AC6、R08-AC10
- [ ] 2. 任务信息与状态徽标
  - 说明：`task-status-badge.tsx`（查表，文字 + 图标 + 颜色）、`task-info.tsx`（全部字段、无截止日期文案、预算原样显示）、`task-detail-skeleton.tsx`
  - 对应验收标准：R08-AC1、R08-AC2
- [ ] 3. 详情页面骨架
  - 说明：`app/tasks/[taskId]/page.tsx` + `task-detail-view.tsx`（加载、404、错误 + Retry、`<title>`、按 `ownedByMe` 决定是否渲染结果区）
  - 对应验收标准：R08-AC8、R08-AC9、R08-AC10
- [ ] 4. 匹配到的 Agent
  - 说明：`matched-agents.tsx`（复用 AgentCard 与分页、规则说明、空状态提示）
  - 对应验收标准：R08-AC3、R08-AC4
- [ ] 5. 交付结果与选定最终结果
  - [ ] 5.1 `task-results.tsx`、`task-result-item.tsx`（文字 / 链接 / 图片查表渲染、安全链接、图片预览、空状态、最终结果高亮置顶）
  - [ ] 5.2 `select-final-button.tsx`（AlertDialog 确认、mutation、缓存更新、可用条件、409 处理）
  - [ ] 5.3 mock：新发布任务为前 2 个匹配 Agent 生成示例结果（已确认）
  - 对应验收标准：R08-AC5、R08-AC6、R08-AC7、R08-AC9
- [ ] 6. 编写测试
  - 说明：`TaskStatusBadge` 测试（五种状态各自的文字）；`TaskResultItem` 测试（文字保留换行；链接 `target="_blank"` 且 `rel="noopener noreferrer"`；`javascript:` 链接按文本显示；图片有 alt，点击打开预览，Esc 关闭）；`TaskDetailView` 组件测试（基于 MSW：发布者看到结果区与按钮；非发布者看不到结果区且未发出 results 请求；无匹配时显示提示；404；500 显示 Retry）；`SelectFinalButton` 测试（点击打开确认，取消不发请求；确认后发 POST，任务状态变 Completed、该结果显示 Final、其他按钮禁用；409 时 toast 并重新获取；Completed/Closed 任务按钮全部禁用）；端到端：用 R07 表单发布一个新任务后，跳转到的详情页显示刚填写的标题、分类、Tag、描述、预算、截止日期（补上 R07 推迟的断言）；用种子任务完成「查看匹配 → 预览图片 → Select as Final → 状态变为 Completed」；非发布者打开同一任务只看到任务信息和匹配 Agent；375px 宽度下键盘操作对话框且焦点返回按钮
  - 对应验收标准：R08-AC1 ~ R08-AC10
- [ ] 7. 自测并对照 requirements.md 逐条验收
