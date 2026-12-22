# R05 Agent 详情 - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 数据用 `packages/api-client` 生成的 hooks 获取，不直接写 `fetch`（AGENTS.md「常见改动」「架构与数据流」）
- 权限判断以后端为准：是否作者、是否已添加由接口返回的 `ownedByMe`、`usedByMe` 决定（AGENTS.md「架构与数据流」）
- 时间字段是 ISO 8601 字符串（AGENTS.md「接口约定（OpenAPI）」）
- 只在 web 用的组件放 `apps/web/src/components/`（AGENTS.md「目录结构（目标）」）
- 加载失败 toast 由 `QueryCache.onError` 统一处理（AGENTS.md「架构与数据流」）
- 使用 Metadata API 管理 head（AGENTS.md「Ultracite 代码规范 › 框架专用规范」），客户端数据场景见「风险与取舍」
- 无障碍与 React 规范（AGENTS.md「Ultracite 代码规范 › 无障碍」「React 与 JSX」）

## 方案概述

- `app/agents/[agentId]/page.tsx`：服务端组件，读取 `params`（Next.js 16 中 `params` 为 Promise，按 `node_modules/next/dist/docs/` 确认写法），渲染客户端组件 `<AgentDetailView agentId={...} />`；`generateMetadata` 只看 `agentId` 格式、不取数据：合法 UUID 时为通用标题，格式非法（页面调用 `notFound()`）时为「Not found」，与 `app/not-found.tsx` 一致（任务 6 自测发现：页面调用 `notFound()` 时仍使用本页的元数据，静态通用标题会让非法 ID 的 404 页标题显示为「Agent Details」）。
- `components/agent/agent-detail-view.tsx`：`useGetAgent(agentId)`；按 query 状态在 return 前算出要渲染的分支（骨架 / 404 / 错误 / 内容）。`ApiError.status === 404` 时调用 Next.js `notFound()` 不可行（客户端组件），暂按渲染统一的 `<NotFoundState />` 组件（同时供 `app/not-found.tsx` 使用）。
- 数据到达后渲染 `<title>{agent.name} · Agent Market</title>`（React 19 会提升到 head）。
- **USE FREE**：`components/agent/use-free-button.tsx` 导出 `useAddFreeAgent(agentId)` 和展示组件 `UseFreeButton`。`useAddFreeAgent` 用 R03 的 `requireAuth` 包装点击、调用 `useAddUsedAgent()` mutation（`PUT /me/used-agents/{agentId}`）；PUT 成功后先 `cancelQueries` 详情查询（避免登录后重新获取的旧响应覆盖），再 `setQueryData` 把 `usedByMe` 置为 `true`、toast 成功，然后 `invalidateQueries` 详情和「我在用的 Agent」列表；请求中按钮 `disabled` + loading 图标，并用 ref 防止连续点击重复请求。成功、失败处理写在 mutation 选项里（组件卸载后仍执行）。
  - `useAddFreeAgent` 在 `AgentDetailView`（一直挂载）里调用，而不是在按钮里：登录后 `ApiAuthBridge` 会重置查询，详情短暂回到骨架、按钮被卸载，放在按钮里会丢失待执行的登录动作（Privy 的 `onComplete` 可能在重置之后才触发）和请求中状态。（实现任务 3 时调整）
  - 显示条件：`isFree && (usedByMe || status === listed)`；`usedByMe` 为真时显示禁用的「Added」。作者看自己已下架的免费 Agent 时不显示 USE FREE，因为后端对已下架 Agent 返回 409，按钮必然失败。（实现任务 3 时补充）
- **登录后状态刷新**：登录前取到的详情没有个人字段；R03 的 `ApiAuthBridge` 在登录账号变化时 `resetQueries()`（不是 `invalidateQueries()`，会清掉旧账号的数据），详情重新获取后 `usedByMe`、`ownedByMe` 正确。若登录后发现已添加，USE FREE 的待执行动作仍调用 PUT（幂等），无副作用。
- **Edit 入口**：`ownedByMe` 为真时显示 `<Link href={`/agents/${id}/edit`}>`，样式用 `buttonVariants`。
- 作者地址：完整显示（`font-mono break-all`）+ 复制按钮（复用 R03 的复制逻辑，抽成 `components/copy-button.tsx`）。
- 日期格式：`lib/format.ts` 增加 `formatDate(iso)`，用 `Intl.DateTimeFormat('en', { dateStyle: 'medium' })`。

## 涉及模块 / 文件

```text
apps/web/src/
├── app/agents/[agentId]/page.tsx       # 替换 R03 占位
├── app/not-found.tsx                   # 新增，复用 NotFoundState
├── components/agent/agent-detail-view.tsx
├── components/agent/agent-detail-skeleton.tsx
├── components/agent/use-free-button.tsx
├── components/not-found-state.tsx
├── components/copy-button.tsx          # 从 R03 user-menu 中抽出复用
├── lib/format.ts                       # 增加 formatDate
└── messages/en.ts                      # 增加 agentDetail 文案
```

## 数据模型

使用 R02 的 `AgentDetail`（不含 `endpoint`）。

## 接口设计

使用 R02 已定义接口：`GET /agents/{agentId}`（可选登录）、`PUT /me/used-agents/{agentId}`（需登录，幂等）。不新增接口。

## 关键流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant B as USE FREE
  participant R as requireAuth
  participant M as useAddUsedAgent
  U->>B: 点击
  B->>R: requireAuth(add)
  R-->>B: 已登录或登录完成后执行 add
  B->>M: PUT /me/used-agents/{id}
  alt 成功
    M-->>B: 置 usedByMe=true，按钮变 Added，toast
  else 失败（如 409 已下架/非免费）
    M-->>B: 按钮恢复，toast 错误信息
  end
```

## 异常与边界情况

- PUT 返回 409（Agent 已下架或不是免费）或 404：toast 后端 message，并重新获取详情。
- 401（token 失效）：toast「Your session has expired. Please log in again.」。
- `agentId` 格式非法：按 404 处理（后端返回 404）。
- 详情查询遇到 404 不重试（其他错误仍按默认重试 3 次），避免骨架停留数秒才显示 404；重新获取得到 404 时（如作者登出后看已下架的 Agent），即使缓存里还有旧数据也显示 404，标题为「Not found · Agent Market」。
- 描述中的换行：`whitespace-pre-line` 保留；不渲染 HTML，避免 XSS。
- Tag 很多时换行展示，不截断。

## 风险与取舍

- 页面标题用 React 19 `<title>` 元素而非 `generateMetadata`（客户端取数，已确认）。对 SEO 影响有限，第一版可接受。
- 不新增依赖。
