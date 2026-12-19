# R04 Agent 市场 - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 新页面在 `apps/web/src/app/` 下按路由新建，数据用 `packages/api-client` 生成的 hooks 获取（AGENTS.md「常见改动」）
- 页面和组件不直接写 `fetch`、不手写请求和响应类型（AGENTS.md「架构与数据流」）
- 列表接口分页参数 `page`、`pageSize`（AGENTS.md「接口约定（OpenAPI）」）
- 只在 web 用的组件放 `apps/web/src/components/`；共享组件用 shadcn CLI 加到 `packages/ui`（AGENTS.md「目录结构（目标）」「常见改动」）
- UI：Tailwind CSS 4、shadcn/ui（`@base-ui/react`）、lucide-react（AGENTS.md「技术栈」）
- 加载失败提示由 `QueryCache.onError` 统一 toast（AGENTS.md「架构与数据流」）
- Next.js 16 `typedRoutes`（AGENTS.md「技术栈」）；写代码前读 `node_modules/next/dist/docs/` 中 `useSearchParams`、`useRouter` 相关文档（AGENTS.md「注意事项」）
- React：`key` 用唯一 ID、多分支在 return 前算好、不在组件内定义组件（AGENTS.md「Ultracite 代码规范 › React 与 JSX」）
- 无障碍：表单控件有 label、语义化元素（AGENTS.md「Ultracite 代码规范 › 无障碍」）
- 性能：顶层正则、避免循环中展开累积（AGENTS.md「Ultracite 代码规范 › 性能」）

## 方案概述

- **页面结构**：`app/agents/page.tsx` 为服务端组件，导出 `metadata`，渲染静态标题与说明（作为稳定的 LCP 元素），内嵌客户端组件 `<AgentMarket />`，并用 `<Suspense>` 包裹（`useSearchParams` 需要）。
- **URL 状态**：`apps/web/src/components/agent/use-market-filters.ts` 用 `useSearchParams` 读取筛选，用 Next.js 支持的 `window.history.replaceState` 在同页更新。筛选变化基于浏览器当前 URL 合并，连续操作可以同步读取刚写入的值，保留无关查询参数和滚动位置。参数为 `category`（分类 ID）、`tags`（逗号分隔 Tag ID）、`free`（`1`）、`q`、`page`。纯函数 `parseMarketFilters(searchParams, categories)` 校验分类存在、Tag 属于分类、页码为正整数，无效值回落默认。
- **数据**：`useListCategories()`（`staleTime: Infinity`）和 `useListAgents({ categoryId, tagIds, freeOnly, keyword, page, pageSize: 20 })`。同一筛选条件下翻页时通过 `placeholderData` 保留上一页，条件变化时显示骨架直到新结果到达。
- **搜索防抖**：筛选 hook 保留本地输入草稿，300ms 后写入 URL（`use-debounced-value.ts`，放 `apps/web/src/hooks/`）。清空立即生效，浏览器前进或后退时丢弃未提交的草稿。
- **组件**：
  - `components/agent/agent-card.tsx`：`<article>` + 标题内 `<Link>` 覆盖整卡（伪元素扩展点击区域），描述 `line-clamp-2`，Tag 用 shadcn `badge`，前 4 个 + `+N`；免费标识用 badge。R05、R08、R09 复用。
  - `components/agent/agent-card-skeleton.tsx`
  - `components/agent/market-filters.tsx`：分类用 shadcn `select`（含 All），Tag 用 `toggle-group`（多选，使用可见标签命名），Free only 用 `switch` + `label`，搜索用 `input` + `label`（视觉隐藏）。在 768px 以下用 `collapsible` 提供折叠开关，桌面保持展开。
  - `components/pagination-bar.tsx`：基于 shadcn `pagination`，用 Next.js `Link` 在同页翻页并保留查询参数。页码区显示首页、末页、当前页及相邻页，省略较长的间隔。
  - 空状态用现有 `empty`，错误状态内嵌「Retry」按钮调用 `refetch()`。
- **网格**：`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`。

## 涉及模块 / 文件

```text
apps/web/src/
├── app/agents/page.tsx                       # 替换 R03 占位
├── components/agent/
│   ├── agent-market.tsx
│   ├── agent-card.tsx
│   ├── agent-card-skeleton.tsx
│   ├── market-filters.tsx
│   ├── use-market-filters.ts
│   └── parse-market-filters.ts
├── components/pagination-bar.tsx
├── hooks/use-debounced-value.ts
└── messages/en.ts                            # 增加 market 文案
packages/ui/src/components/{badge,select,switch,toggle-group,pagination,collapsible}.tsx   # shadcn CLI 添加
```

## 数据模型

使用 R02 的 `Category`、`Tag`、`AgentSummary`、`Page<AgentSummary>`；前端筛选状态：

```ts
type MarketFilters = {
  categoryId: string | null;
  tagIds: string[];
  freeOnly: boolean;
  keyword: string;
  page: number;
};
```

## 接口设计

使用 R02 已定义接口：`GET /categories`、`GET /agents`（`categoryId`、`tagIds`、`freeOnly`、`keyword`、`page`、`pageSize=20`）。不新增接口。

## 关键流程

```mermaid
flowchart LR
  URL[URL 查询参数] -->|parseMarketFilters| F[MarketFilters]
  F --> Q[useListAgents]
  Q --> G[卡片网格 / 骨架 / 空 / 错误]
  UI[筛选控件] -->|更新并重置 page=1| URL
  PG[分页] -->|只改 page| URL
```

## 异常与边界情况

- 分类列表加载中时：暂时保留 URL 中的分类和 Tag，等分类到达后解析时忽略无效值。下一次更新筛选时把有效值写回 URL。
- 当前页超出总页数（例如数据减少后）：显示空状态并提供回到第 1 页的链接。
- 搜索关键字前后空格：trim 后为空视为无关键字。
- 筛选结果为空且无任何条件：空状态文案为「还没有 Agent」，不显示 Clear filters。
- 浏览器前进/后退：筛选状态从 URL 恢复。

## 风险与取舍

- 客户端取数会让列表晚于外壳出现；LCP 元素用服务端渲染的标题与说明，配合骨架，预计满足 < 2.5s（测量条件已确认，见 requirements.md）。若不满足，再评估在非 mock 模式用服务端预取 + `HydrationBoundary`。
- shadcn 组件 `badge`、`select`、`switch`、`toggle-group`、`pagination`、`collapsible` 通过 CLI 添加到 `packages/ui`，可能带来 `@base-ui/react` 以外的新依赖，添加时核对；如有新增依赖需暂停确认。
- 作者显示为收款钱包地址缩写（已确认）。
