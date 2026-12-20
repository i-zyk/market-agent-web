# R09 个人中心 - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 新页面放 `apps/web/src/app/`，数据用 `packages/api-client` 生成的 hooks 获取（AGENTS.md「常见改动」）
- 权限以后端为准：「我的」列表由后端按 token 返回（AGENTS.md「架构与数据流」）
- 列表接口统一分页 `page`、`pageSize`；金额字符串原样显示；时间 ISO 8601（AGENTS.md「接口约定（OpenAPI）」）
- 只在 web 用的组件放 `apps/web/src/components/`；共享组件用 shadcn CLI 加到 `packages/ui`（AGENTS.md「常见改动」）
- 加载失败 toast 由 `QueryCache.onError` 统一处理（AGENTS.md「架构与数据流」）
- 用语义化元素和原生/Base UI 组件实现标签页，不给 div 加键盘事件（AGENTS.md「Ultracite 代码规范 › 无障碍」）
- 链上钱包（wagmi + viem）属于后期，本期只占位（AGENTS.md「技术栈」链上行；需求 2.2）

## 方案概述

- **页面**：`app/me/page.tsx` 套 `AuthGuard`（内部再套 `Suspense`，因为用到 `useSearchParams`），客户端组件 `components/me/user-center.tsx` 用 shadcn `tabs`（基于 `@base-ui/react`，自带方向键导航与 ARIA；`TabsList` 设 `activateOnFocus`，方向键移动即切换）；当前标签读写 `?tab=`（`tasks` | `agents` | `in-use` | `wallet`，无效值回落 `tasks` 并把 URL 改为 `?tab=tasks`，没有 `?tab=` 时保持 `/me`）。实现时改为用原生 `history.replaceState` 更新（原写 `router.replace`；与 R04 市场筛选一致，Next.js 会同步到 `useSearchParams`，不触发路由导航、不新增历史记录）；每个标签内容组件只在激活时挂载（`TabsContent` 默认不保留未激活面板），避免一次请求所有列表。
- **My Tasks**：`components/me/my-tasks-tab.tsx`，`useListMyTasks({ status, page, pageSize: 20 })`；状态筛选用 `select`（All + 五种状态，选项标签复用 R08 的 `TASK_STATUS_META`）；每行 `<Link>` 到 `/tasks/[id]`，显示标题、`TaskStatusBadge`、`<预算> USDC`、`formatDate(createdAt)`。筛选与页码为组件 state（技术参考未规定，暂按不同步 URL）。
- **My Agents**：`components/me/my-agents-tab.tsx`，`useListMyAgents({ page, pageSize: 20 })`；每行显示名称（链接到详情）、分类、Listed/Unlisted 徽标、「Edit」链接、上下架按钮。`components/me/agent-status-toggle.tsx`：Unlist 用 `alert-dialog` 确认后 `useUpdateAgentStatus({ status: 'unlisted' })`；Relist 直接调用。成功后 `invalidateQueries` 我的 Agent、市场列表、该 Agent 详情。
- **Agents in Use**：`components/me/used-agents-tab.tsx`，`useListUsedAgents({ page, pageSize: 20 })`，复用 `AgentCard` 并在卡片外附加「Remove」按钮（`useRemoveUsedAgent()`）；已下架项显示 Unlisted 徽标。移除成功后 `invalidateQueries` 在用列表与该 Agent 详情（`usedByMe` 恢复为 false）。
- **Wallet**：`components/me/wallet-tab.tsx`，纯静态，三张 `card`，文案来自 messages，「Coming soon」徽标，不发请求。
- 空状态统一用 `empty` 组件，入口按钮用 `requireAuth` 无关的普通 `Link`（此处已登录）。
- **共用部分**（实现时补充）：`components/me/list-states.tsx`（骨架、错误 + Retry、空状态）；`components/me/use-list-page.ts`（`usePageClamp`：当前页变空且不是第 1 页时回到最后一页）。
- **键盘与焦点**（实现时补充）：上下架按钮在两种状态间共用同一个元素，确认对话框用 `finalFocus` 把焦点还给它；上下架、移除请求进行中用 `aria-disabled` + 处理函数里拦截（不用原生 `disabled`，否则正在聚焦的按钮会失焦）；移除后列表项卸载，焦点移到一直挂载的列表容器上。
- **链接样式的按钮**（实现时补充）：链接复用 `buttonVariants` 时用 `cn(buttonVariants(...))`，否则基础样式里的 `border-transparent` 会盖住 outline 变体的边框。

## 涉及模块 / 文件

```text
apps/web/src/
├── app/me/page.tsx                       # 替换 R03 占位
├── components/me/user-center.tsx
├── components/me/my-tasks-tab.tsx
├── components/me/my-agents-tab.tsx
├── components/me/agent-status-toggle.tsx
├── components/me/used-agents-tab.tsx
├── components/me/wallet-tab.tsx
├── components/me/parse-user-center-tab.ts
├── components/me/list-states.tsx
├── components/me/use-list-page.ts
└── messages/en.ts                        # userCenter 文案
packages/ui/src/components/tabs.tsx       # shadcn CLI 添加
biome.json                                # tabs.tsx 加入 shadcn 生成文件的关闭格式化 override（同 dialog.tsx）
```

## 数据模型

使用 R02 的 `Task`、`TaskStatus`、`OwnedAgent`、`AgentDetail`、`Page<T>`。前端标签类型：

```ts
const USER_CENTER_TABS = ["tasks", "agents", "in-use", "wallet"] as const;
type UserCenterTab = (typeof USER_CENTER_TABS)[number];
```

## 接口设计

使用 R02 已定义接口：`GET /me/tasks`、`GET /me/agents`、`PATCH /agents/{agentId}/status`、`GET /me/used-agents`、`DELETE /me/used-agents/{agentId}`。不新增接口。

## 关键流程

```mermaid
sequenceDiagram
  participant A as 作者
  participant T as AgentStatusToggle
  participant D as AlertDialog
  participant API as api-client
  A->>T: Unlist
  T->>D: 确认（说明影响）
  D->>API: PATCH /agents/{id}/status {unlisted}
  API-->>T: OwnedAgent(status=unlisted)
  T-->>A: 徽标变 Unlisted，市场缓存失效
  A->>T: Relist
  T->>API: PATCH /agents/{id}/status {listed}
  API-->>T: OwnedAgent(status=listed)
```

## 异常与边界情况

- 删除或下架导致当前页为空且不是第 1 页：自动回到上一页。
- 上下架请求进行中：按钮禁用，防止重复提交。
- 状态筛选无结果：空状态文案区分「没有任务」与「该状态下没有任务」。
- `?tab=` 为无效值：显示 My Tasks 并把 URL 改为 `?tab=tasks`。

## 风险与取舍

- shadcn `tabs` 通过 CLI 添加；`card`、`empty`、`select`、`alert-dialog` 已存在或在前序需求中添加。
- 列表筛选和页码不进 URL，刷新会回到第 1 页（需求只要求市场筛选同步 URL）。
- 不新增依赖。
