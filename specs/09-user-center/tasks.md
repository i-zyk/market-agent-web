# R09 个人中心 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [ ] 1. 标签页框架
  - 说明：shadcn CLI 添加 `tabs`；`parse-user-center-tab.ts`；`app/me/page.tsx` + `user-center.tsx`（AuthGuard、`?tab=` 同步、激活时挂载）
  - 对应验收标准：R09-AC1、R09-AC8
- [ ] 2. My Tasks
  - 说明：`my-tasks-tab.tsx`（状态筛选、分页、链接到详情、骨架、空状态、错误 + Retry）
  - 对应验收标准：R09-AC2、R09-AC7
- [ ] 3. My Agents 与上下架
  - 说明：`my-agents-tab.tsx`、`agent-status-toggle.tsx`（Unlist 确认、Relist 直接执行、缓存失效、失败 toast、请求中禁用）
  - 对应验收标准：R09-AC3、R09-AC4、R09-AC7
- [ ] 4. Agents in Use
  - 说明：`used-agents-tab.tsx`（AgentCard + Remove、Unlisted 标注、缓存失效、空状态）
  - 对应验收标准：R09-AC5、R09-AC7
- [ ] 5. Wallet 占位
  - 说明：`wallet-tab.tsx`（三张卡片、说明文字、Coming soon、不发请求）
  - 对应验收标准：R09-AC6
- [ ] 6. 编写测试
  - 说明：`parseUserCenterTab` 单元测试（四个有效值、无效值回落 tasks）；`UserCenter` 组件测试（`?tab=agents` 打开对应标签；切换标签更新 URL；方向键切换标签；未激活标签不发请求）；`MyTasksTab` 测试（基于 MSW：只列出当前用户的任务；按状态筛选后请求带 `status`；空状态有 Post a Task 链接）；`AgentStatusToggle` 测试（Unlist 打开确认，取消不发请求，确认后徽标变 Unlisted；Relist 直接发请求；失败时 toast 且状态不变）；`UsedAgentsTab` 测试（Remove 后从列表消失并 toast）；`WalletTab` 测试（三张卡片与 Coming soon，渲染时无网络请求）；端到端：USE FREE 添加 Agent → Agents in Use 可见 → Remove → 详情页按钮恢复 USE FREE；Unlist 自己的 Agent → 市场搜不到 → Relist 后重新出现；375px 宽度下键盘完成标签切换与各操作
  - 对应验收标准：R09-AC1 ~ R09-AC8
- [ ] 7. 自测并对照 requirements.md 逐条验收
