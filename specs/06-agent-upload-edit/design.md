# R06 上传与编辑 Agent - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 表单用 TanStack Form + Zod 4（AGENTS.md「技术栈」）
- 前端表单校验只为体验，不能代替后端校验（AGENTS.md「架构与数据流」）
- 数据和提交都走 `packages/api-client` 生成的 hooks，不手写请求类型；请求体类型用生成的 `AgentInput`（AGENTS.md「架构与数据流」）
- 接口字段 camelCase（AGENTS.md「接口约定（OpenAPI）」）
- 新页面放 `apps/web/src/app/`；只在 web 用的组件放 `apps/web/src/components/`（AGENTS.md「常见改动」）
- 收款地址默认值来自当前登录用户的钱包地址：通过 R03 的 `useAuth().user.walletAddress` 获取（真实模式为 Privy 钱包，mock 模式为 `MOCK_USER` 的地址）（AGENTS.md「技术栈」登录行）
- 接口地址只有作者本人能看到（需求 5；通过 `GET /me/agents/{agentId}` 获取，见 R02 接口设计）
- 无障碍：表单控件有 label；错误与输入关联（AGENTS.md「Ultracite 代码规范 › 无障碍」）
- 输入校验与清理（AGENTS.md「Ultracite 代码规范 › 安全」）；顶层正则（AGENTS.md「Ultracite 代码规范 › 性能」）
- 用 `ApiError` 处理错误，提前返回减少嵌套（AGENTS.md「Ultracite 代码规范 › 错误处理与调试」）

## 方案概述

- **校验 schema**：`apps/web/src/lib/validation/agent-schema.ts` 用 Zod 4 定义 `agentFormSchema`，规则来自需求 3.4；长度用 `lib/text.ts` 的 `countChars(value)`（trim 后 `Array.from(value).length`，已确认）+ `.refine`；`endpoint` 用顶层正则校验 `https://` 并 `URL.canParse`；`payoutAddress` 用顶层正则 `/^0x[0-9a-fA-F]{40}$/`；Tag 属于所选分类的校验在组件层通过 `categories` 数据做 `superRefine`（schema 工厂 `createAgentFormSchema(categories)`）。数值常量（如 `NAME_MAX = 50`）集中命名。
- **表单组件**：`components/agent/agent-form.tsx`，props：`mode: 'create' | 'edit'`、`defaultValues`、`onSubmit`、`submitLabel`。用 TanStack Form `useForm` + `validators: { onBlur, onChange 于提交后 }`；字段组件包装为 `components/form/form-field.tsx`（label、描述、字数、错误、`aria-*`）。
- **分类 + Tag 选择**：`components/form/category-tag-field.tsx`（R07 复用），props：`maxTags`、`categoryId`、`tagIds`、`onChange`、`hint`；分类用 `select`，Tag 用 `toggle-group`（多选，满额时禁用未选项），未选分类时禁用并提示。切换分类时清空 Tag。
- **说明文案**：Tag 区上方用 `packages/ui` 的 `alert`（shadcn 添加）展示「Tag 决定能接到哪些任务」的说明及需求 4.1 的例子。
- **上传页**：`app/agents/new/page.tsx` 套 `AuthGuard`；`components/agent/create-agent-page.tsx` 用 `useCreateAgent()`，`payoutAddress` 默认值取 `useAuth().user?.walletAddress ?? ''`（钱包地址在 ready 后才有，用 `form.setFieldValue` 在未被用户修改时补填）；成功后 `invalidateQueries` 市场列表与「我的 Agent」，`router.push('/agents/[id]')`。
- **编辑页**：`app/agents/[agentId]/edit/page.tsx` 套 `AuthGuard`；`components/agent/edit-agent-page.tsx` 用 `useGetMyAgent(agentId)`（`/me/agents/{id}`）获取含 endpoint 的数据，403 → 无权限状态，404 → NotFoundState；保存用 `useUpdateAgent()`，成功后更新详情缓存并跳转详情。
- **服务端错误映射**：`lib/apply-field-errors.ts` 把 `ApiError.fieldErrors` 映射到 TanStack Form 的字段错误（`form.setFieldMeta`），未匹配字段的错误 toast。
- **焦点**：提交校验失败后聚焦第一个错误字段（按字段顺序查找 `aria-invalid="true"` 的元素）。

## 涉及模块 / 文件

```text
apps/web/src/
├── app/agents/new/page.tsx                    # 替换 R03 占位
├── app/agents/[agentId]/edit/page.tsx         # 替换 R03 占位
├── components/agent/agent-form.tsx
├── components/agent/create-agent-page.tsx
├── components/agent/edit-agent-page.tsx
├── components/form/form-field.tsx
├── components/form/category-tag-field.tsx     # R07 复用
├── components/forbidden-state.tsx
├── lib/validation/agent-schema.ts
├── lib/text.ts
├── lib/apply-field-errors.ts
└── messages/en.ts                             # agentForm 文案
packages/ui/src/components/alert.tsx           # shadcn CLI 添加
```

## 数据模型

表单值（与生成的 `AgentInput` 一致）：

```ts
type AgentFormValues = {
  name: string;
  categoryId: string;
  tagIds: string[];
  description: string;
  authorDescription: string;
  endpoint: string;
  payoutAddress: string;
  isFree: boolean;
};
```

## 接口设计

使用 R02 已定义接口：`GET /categories`、`POST /agents`、`GET /me/agents/{agentId}`、`PATCH /agents/{agentId}`。不新增接口。

## 关键流程

```mermaid
flowchart TD
  A[打开 /agents/new] --> G{已登录?}
  G -->|否| L[AuthGuard 显示登录]
  L --> G
  G -->|是| F[表单：默认收款地址=登录钱包]
  F --> V{前端校验通过?}
  V -->|否| E[就地显示错误 + 聚焦首个错误]
  V -->|是| S[POST /agents]
  S -->|字段错误| M[映射到字段]
  S -->|其他错误| T[toast，保留内容]
  S -->|成功| D[toast + 跳转详情页]
```

## 异常与边界情况

- 分类数据加载失败：分类/Tag 区显示错误与 Retry，提交按钮禁用。
- 编辑时原 Tag 已不属于所选分类（平台调整了分类）：加载时剔除并提示用户重新选择。
- 用户在钱包地址补填之前已手动输入：不覆盖用户输入。
- 输入首尾空白：提交前 trim（名称、描述、URL、地址）。
- 离开页面时表单未保存：技术参考与需求均未要求，暂不做离开确认。

## 风险与取舍

- shadcn `alert` 通过 CLI 添加；`toggle-group`、`select`、`switch` 已在 R04 添加。
- 不引入 viem，EVM 地址只做格式校验（已确认）。
- 字数口径已确认为 trim 后按码点计数；以后若调整只需改 `countChars`。
