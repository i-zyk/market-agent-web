# R07 发布任务 - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 表单用 TanStack Form + Zod 4（AGENTS.md「技术栈」）
- 前端校验只为体验，最终以后端为准；匹配逻辑由后端实现，前端只展示数量（AGENTS.md「架构与数据流」；需求 4.1）
- 金额用字符串表示的十进制数，时间用 ISO 8601 字符串（AGENTS.md「接口约定（OpenAPI）」）
- 请求走 `packages/api-client` 生成的 hooks，请求体类型用生成的 `TaskInput`（AGENTS.md「架构与数据流」）
- 新页面放 `apps/web/src/app/`；只在 web 用的组件放 `apps/web/src/components/`（AGENTS.md「常见改动」）
- 无障碍：表单 label、可感知的动态更新（AGENTS.md「Ultracite 代码规范 › 无障碍」）
- 含义不明的数字提取为命名常量；顶层正则（AGENTS.md「Ultracite 代码规范 › 类型安全与显式声明」「性能」）

## 方案概述

- **校验 schema**：`lib/validation/task-schema.ts` 的 `createTaskFormSchema(categories, getToday)`：标题、描述长度复用 R06 的 `countChars`；预算用顶层正则 `/^(?:0|[1-9]\d{0,17})(?:\.\d{1,2})?$/` 并要求不全为 0（字符串比较，不转浮点）；`deadline` 可选，`YYYY-MM-DD` 字符串与 `getToday()`（表单传 `lib/date.ts` 的 `getLocalToday`，生成本地日期字符串）做字典序比较。`getToday` 作为参数传入，便于测试；它在每次校验时调用，所以页面跨过零点后再提交也按新的「今天」判断。`toTaskInput` 把空的 `deadline` 去掉后作为请求体。
  - 实现时的调整（2026-12-19）：原设计第二个参数是 `today` 字符串，但 schema 在渲染时创建，页面跨零点后不操作直接提交会沿用旧日期，与「提交时重新计算 today」矛盾，改为传取值函数。
  - 与 R06 共用的规则（必填 + 长度、分类必选且存在、Tag 数量、Tag 属于所选分类）抽到 `lib/validation/common.ts`，`agent-schema.ts` 改为复用，行为不变。
- **表单**：`components/task/task-form.tsx`，复用 R06 的 `form-field.tsx` 与 `category-tag-field.tsx`（`maxTags=5`）；预算用 `input-group`（`inputMode="decimal"`）+ 「USDC」后缀 + 说明文案；截止日期用 `<Input type="date" min={today}>`。与 R06 共用的输入框包装（`components/form/text-controls.tsx`）和错误工具（`lib/form-errors.ts`：取第一条错误、提交失败文案、按 ID 聚焦）从 `agent-form.tsx` 抽出。
- **匹配数量**：`components/task/matching-count.tsx`，接收 `categoryId`、`tagIds`，放在 Tag 选择区正下方（调整 Tag 时就能看到数量变化）；把分类和排序后的 Tag 编成一个字符串，用 R04 的 `useDebouncedValue`（300ms）防抖（比较字符串而不是数组引用，其他字段输入引起的重渲染不会重置计时），再调用 `useGetMatchingAgentCount({ categoryId, tagIds })`，`enabled` 条件为分类与至少 1 个 Tag；容器 `role="status"` 始终挂载；N=0 显示提示文案（警示色，仍可发布）；请求失败显示简短错误（不弹 toast：查询设置 `meta: { skipGlobalErrorToast: true }`，见 R02-AC10；只重试 1 次）。防抖等待期间和请求期间都显示「Checking…」，响应到达后更新数量。
- **页面**：`app/tasks/new/page.tsx` 套 `AuthGuard`；`components/task/create-task-page.tsx` 用 `useCreateTask()`，成功后把返回的任务写入详情缓存（跳转后直接显示）、`invalidateQueries` 「我的任务」、toast「Task posted」，`router.push('/tasks/[id]')`；请求期间换了账号时不写缓存、不跳转（复用 R06 的 `useSessionCheck`）；字段错误映射复用 R06 的 `apply-field-errors.ts`。

## 涉及模块 / 文件

```text
apps/web/src/
├── app/tasks/new/page.tsx                 # 替换 R03 占位
├── components/task/task-form.tsx
├── components/task/matching-count.tsx
├── components/task/create-task-page.tsx
├── components/form/text-controls.tsx      # 从 agent-form 抽出，R06/R07 共用
├── lib/validation/task-schema.ts
├── lib/validation/common.ts               # 从 agent-schema 抽出，R06/R07 共用
├── lib/form-errors.ts                     # 从 agent-form 抽出，R06/R07 共用
├── lib/date.ts
└── messages/en.ts                         # taskForm 文案
```

## 数据模型

```ts
type TaskFormValues = {
  title: string;
  categoryId: string;
  tagIds: string[];
  description: string;
  budget: string;         // 十进制字符串，单位 USDC
  deadline: string;       // '' 或 'YYYY-MM-DD'；提交时 '' 转为不传
};
```

## 接口设计

使用 R02 已定义接口：`GET /categories`、`GET /agents/matching-count`（`categoryId`、`tagIds`）、`POST /tasks`。不新增接口。

## 关键流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant F as TaskForm
  participant C as MatchingCount
  participant A as api-client
  U->>F: 选分类 / Tag
  F->>C: categoryId, tagIds
  C->>C: 防抖 300ms
  C->>A: GET /agents/matching-count
  A-->>C: { count }
  C-->>U: N agents match（role=status）
  U->>F: 提交
  F->>A: POST /tasks
  A-->>F: Task
  F-->>U: 跳转 /tasks/[id]
```

## 异常与边界情况

- 预算输入 `0`、`0.00`、`.5`、`1.234`、`-1`、`1e3`：均判为非法；`0.5`、`10`、`10.25` 合法。
- 截止日期为今天：合法；跨零点后表单未刷新：提交时重新计算 `today`。
- 快速切换 Tag：防抖 + TanStack Query 按 key 缓存，旧请求结果不会覆盖新选择。
- 匹配数量请求失败不影响提交。

## 风险与取舍

- 预算只做字符串级别校验，避免浮点误差。
- 原生日期控件在不同浏览器外观不一致，但无障碍和移动端体验较好，且不新增依赖（已确认）。
- 不新增依赖。
