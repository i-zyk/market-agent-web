# R08 任务详情 - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 数据用 `packages/api-client` 生成的 hooks 获取（AGENTS.md「常见改动」「架构与数据流」）
- 匹配和权限以后端为准：匹配列表与排序由后端返回；是否发布者由 `ownedByMe` 决定（AGENTS.md「架构与数据流」；需求 4.1）
- 金额是十进制字符串，原样显示不转浮点；时间 ISO 8601；列表分页 `page`、`pageSize`（AGENTS.md「接口约定（OpenAPI）」）
- 只在 web 用的组件放 `apps/web/src/components/`；共享组件用 shadcn CLI 加到 `packages/ui`（AGENTS.md「常见改动」）
- 图片用 Next.js `<Image>` 并提供 alt（AGENTS.md「Ultracite 代码规范 › 框架专用规范」「无障碍」）
- `target="_blank"` 的链接加 `rel="noopener noreferrer"`；不用 `dangerouslySetInnerHTML`（AGENTS.md「Ultracite 代码规范 › 安全」）
- 多分支渲染在 return 前用变量或查表算好，不嵌套三元（AGENTS.md「Ultracite 代码规范 › React 与 JSX」「代码组织」）

## 方案概述

- **页面**：`app/tasks/[taskId]/page.tsx`（服务端外壳）→ 客户端 `components/task/task-detail-view.tsx`，`useGetTask(taskId)`；数据到达后渲染 `<title>`（同 R05 的取舍）。
- **任务信息**：`components/task/task-info.tsx`；状态徽标 `components/task/task-status-badge.tsx` 用查表 `TASK_STATUS_META: Record<TaskStatus, { label, variant, icon }>`（R09 复用），文字 + 图标 + 颜色。
- **匹配到的 Agent**：`components/task/matched-agents.tsx`，`useListTaskMatchedAgents(taskId, { page, pageSize: 20 })`；页码用组件内 state（不同步 URL，技术参考未规定，暂按此）；复用 R04 的 `AgentCard`、`AgentCardSkeleton`、`PaginationBar`（按钮模式）；空状态文案提示减少 Tag 或换分类。
  - 实现时补充（2026-12-19）：R04 的 `PaginationBar` 原本只有链接模式，这里新增按钮模式（传 `onPageChange` 而不是 `getPageHref`，二选一的联合类型），页码按钮共用一个点击处理函数、目标页码放在 `data-page`。`AgentCard` 新增可选的 `headingLevel`（默认 `h2`），任务详情里卡片位于「Matched agents」h2 区域内，用 `h3` 保持标题层级正确。
- **交付结果**：`components/task/task-results.tsx`，仅在 `task.ownedByMe` 时渲染并调用 `useListTaskResults(taskId, { page, pageSize: 20 })`（`enabled: ownedByMe`，403 不重试），满足「非发布者不请求」；超过一页时同样用按钮模式分页。单条 `task-result-item.tsx`：内容按 `contentType` 查表选择渲染组件（`TextResult`、`LinkResult`、`ImageResult`）。`ImageResult` 用 `<Image unoptimized>` 缩略图 + shadcn `dialog` 放大预览，alt 为「Result image from <Agent 名称>」。
- **选定最终结果**：`components/task/select-final-button.tsx`，shadcn `alert-dialog` 二次确认；`useSelectFinalResult()` mutation；成功后用返回的 `Task` 更新任务缓存并 `invalidateQueries` 结果列表与「我的任务」；按钮可用条件 = `ownedByMe && status 不是 completed/closed && !isFinal`。外层再用 R03 的 `requireAuth` 包装（发布者一定已登录，作为保险）。
- **最终结果标识**：`isFinal`（或 `id === task.finalResultId`）的条目加边框高亮 + 「Final」徽标，并排在当前页列表首位（前端仅调整显示顺序）。
- **截止日期显示**（实现时补充）：`deadline` 是不带时间的 `YYYY-MM-DD`，用 `formatDate` 会按本地时区解析成前一天，新增 `lib/format.ts` 的 `formatCalendarDate`（按 UTC 解析和格式化）。
- **确认对话框流程**（实现时补充）：点击确认后对话框保持打开、按钮显示进行中，请求结束（成功或失败）后关闭，焦点由 Base UI 返回触发按钮；进行中时其他结果的按钮也禁用，避免并发选定。
- **mock 示例结果**（5.3，实现时补充）：新任务为排名前 2 的匹配 Agent 生成文字、链接各一条结果，提交时间为发布时间后 1 秒、2 秒；生成了结果的任务状态为 `in_progress`（有 Agent 交回结果即为进行中，与 `TaskStatus` 定义一致），没有匹配时仍为 `pending_match`。

## 涉及模块 / 文件

```text
apps/web/src/
├── app/tasks/[taskId]/page.tsx              # 替换 R03 占位
├── components/task/task-detail-view.tsx
├── components/task/task-detail-skeleton.tsx
├── components/task/task-info.tsx
├── components/task/task-status-badge.tsx    # R09 复用
├── components/task/matched-agents.tsx
├── components/task/task-results.tsx
├── components/task/task-result-item.tsx
├── components/task/select-final-button.tsx
└── messages/en.ts                           # taskDetail 文案
packages/ui/src/components/alert-dialog.tsx   # shadcn CLI 添加（dialog 已在 R03 添加）；与 dialog.tsx 一样加入 biome.json 关闭格式化的 override
apps/web/src/components/pagination-bar.tsx    # 新增按钮模式
apps/web/src/components/agent/agent-card.tsx  # 新增 headingLevel
apps/web/src/lib/format.ts                    # formatCalendarDate
packages/api-client/src/mocks/               # 新任务自动生成示例结果（已确认）
```

## 数据模型

使用 R02 的 `Task`、`TaskStatus`、`TaskResult`、`AgentSummary`、`Page<T>`。

## 接口设计

使用 R02 已定义接口：`GET /tasks/{taskId}`、`GET /tasks/{taskId}/matched-agents`、`GET /tasks/{taskId}/results`、`POST /tasks/{taskId}/results/{resultId}/select-final`。不新增接口。

## 关键流程

```mermaid
sequenceDiagram
  participant O as 发布者
  participant B as Select as Final
  participant D as AlertDialog
  participant A as api-client
  O->>B: 点击
  B->>D: 打开确认
  alt 确认
    D->>A: POST .../select-final
    A-->>D: Task(status=completed, finalResultId)
    D-->>O: 关闭对话框，最终结果高亮，其他按钮禁用
  else 取消 / Esc
    D-->>O: 关闭，焦点回到按钮
  end
```

## 异常与边界情况

- 选定接口返回 409（任务已完成，例如另一个标签页已选）：toast 后端 message，并重新获取任务与结果，界面以服务端为准。
- 结果为链接但不是 http(s) 协议（如 `javascript:`）：按纯文本显示，不渲染为链接。
- 图片加载失败：显示占位与「Image failed to load」，保留原始链接。
- 任务已关闭：结果仍可查看，按钮禁用。
- 非发布者访问结果接口返回 403：前端本就不请求；若 `ownedByMe` 与后端不一致，结果区显示无权限说明。

## 风险与取舍

- 结果图片使用 `<Image unoptimized>` 加载任意域名（已确认）；需要关注内容安全，但不涉及脚本执行。
- shadcn `dialog`、`alert-dialog` 通过 CLI 添加。
- mock 自动生成结果的行为只为演示，待「交付结果从哪里来」确认后可能调整。
- 不新增依赖。
