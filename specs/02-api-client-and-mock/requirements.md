# R02 接口客户端与 Mock

> 来源：需求.md 第 2.1 节「第一版目标」第 1、3 条，第 5 节「非功能需求」（接口），第 6 节「依赖与里程碑」阶段 ①；AGENTS.md「接口约定（OpenAPI）」「架构与数据流」

## 背景与目标

第一版要在不依赖后端的情况下点通整个流程，而且接口必须按 OpenAPI 生成、不能手写请求类型。`market-server` 还没建好，所以先在本仓库起草 `openapi.yaml`，用 orval 生成请求函数、类型、TanStack Query hooks 和 MSW mock；后端完成后只改环境变量就能切换到真实接口。同时搭好测试基础设施，供后续需求编写测试。

## 用户故事

- 作为前端开发者，我希望所有页面都通过生成的 hooks 取数，以便接口变更时只需同步 openapi.yaml 并重新生成。
- 作为产品演示者，我希望在没有后端的情况下打开 mock 模式就能完整演示「浏览 → 上传 → 发布 → 匹配 → 选定」流程。
- 作为后端开发者，我希望拿到一份完整的接口草稿，以便在 `market-server` 中按它实现。

## 验收标准

- [✅] R02-AC1：当查看 `packages/api-client` 时，应当是名为 `@market-agent-web/api-client` 的 workspace 包，`exports` 直接指向 `src/`，包含 `openapi.yaml` 草稿，覆盖 design.md「接口设计」列出的全部接口（R03～R09 所需）。
- [✅] R02-AC2：当运行 `pnpm api:generate` 时，orval 根据 `openapi.yaml` 生成请求函数、TS 类型、TanStack Query 5 hooks 和 MSW handler；在未修改 `openapi.yaml` 的情况下再次运行，`git diff` 为空。
- [✅] R02-AC3：当检查 `openapi.yaml` 时，字段全部为 camelCase，时间为 ISO 8601 字符串（`format: date-time` / `date`），金额为十进制字符串，所有列表接口都接受 `page`、`pageSize` 参数；唯一例外是 `GET /categories`（分类表很小，一次返回全部分类及其 Tag，不分页）。
- [✅] R02-AC4：当发出请求时，请求地址以 `NEXT_PUBLIC_API_URL` 为前缀；当调用方提供了 access token 时，请求头带 `Authorization: Bearer <token>`，没有 token 时不带该请求头。
- [✅] R02-AC5：当接口返回非 2xx 时，生成的请求函数应当抛出带 `status`、`code`、`message`（以及可选的字段错误）的 `ApiError`，供页面展示和表单映射。
- [✅] R02-AC6：当 `NEXT_PUBLIC_API_MOCK=true` 时，浏览器启动 MSW，所有 `openapi.yaml` 中的接口由 mock 响应，不启动后端也能使用；当为 `false` 时不启动 MSW，MSW 相关代码不进入首屏 bundle（只在 mock 模式下动态加载）。
- [✅] R02-AC7：当在 mock 模式下执行写操作（创建/编辑/上下架 Agent、USE FREE 添加与移除、发布任务、选定最终结果）后，后续读接口应当反映变化，刷新页面后数据仍然保留。
- [✅] R02-AC8：当 mock 模式首次加载时，应当有种子数据：至少 3 个行业分类、每个分类至少 6 个 Tag、至少 30 个已上架 Agent（含免费与付费）、至少 3 个任务（覆盖多种状态，其中至少一个有多条交付结果）。
- [✅] R02-AC9：当在 mock 模式下产生新匹配（发布任务）或统计匹配数量时，应当按需求 4.1 的规则（上架、同分类、Agent Tag 覆盖任务全部 Tag）过滤；请求任务匹配结果时返回已建立的匹配（包括之后下架的 Agent，符合需求 3.4 和 R09-AC4「已匹配的任务不受影响」），并按「多余 Tag 少优先，相同则上架时间新优先」排序。
- [✅] R02-AC10：当查询（useQuery）失败时，应当由 `QueryCache.onError` 统一弹出 sonner toast，toast 带「Retry」按钮，点击后重新请求该查询；401/403/404 和用 `meta` 显式跳过的查询（如 R07 匹配数量）除外，由页面自己展示错误状态。
- [✅] R02-AC11：当运行测试命令时，单元/组件测试能运行，并能复用 mock handler 模拟接口。

## 不在范围内

- Privy 登录本身和 token 的获取（R03 负责把 token 获取函数注入本包）。
- 把接口草稿迁移到 `market-server`、切换真实接口（需求文档第 6 节阶段 ②，依赖后端）。
- 各页面 UI。

## 依赖

- 依赖 R01 移除旧后端

## 已确认问题

> 以下问题已于 2026-12-18 由用户确认：全部按原暂定方案执行（「mock 模式下的登录」除外，按用户答复执行）。

- **测试框架**（已确认）：单元/组件测试用 Vitest + @testing-library/react（含 @testing-library/user-event）+ jsdom（MSW node 端复用生成的 handler），端到端和 LCP 测量用 Playwright；根脚本 `pnpm test`、`pnpm test:e2e`，turbo 增加 `test` 任务。新增上述开发依赖已获同意。
- **接口通用格式**（已确认，后续仍需与 `market-server` 对齐）：路径前缀 `/api/v1`；分页响应 `{ items, total, page, pageSize }`，`pageSize` 默认 20、最大 100；错误响应 `{ code, message, fieldErrors? }`（`fieldErrors` 为 `{ field, message }[]`）；枚举值用小写 snake_case（如 `in_progress`）；ID 为字符串（UUID）。
- **Mock 的实现方式**（已确认）：继续用 orval 生成 handler，但每个 handler 都传入手写的有状态 resolver（放在 `packages/api-client/src/mocks/`，不属于生成代码），数据存在内存并持久化到 `localStorage`。新增 `@faker-js/faker`（orval mock 生成需要）已获同意。
- **mock 登录用户**（随 R03「mock 模式下的登录」确认）：mock 数据里有一个固定测试用户 `MOCK_USER`（固定 `id`、钱包地址、邮箱），部分种子 Agent 和任务属于该用户；本包导出 `MOCK_USER` 和生成/解析 mock token 的工具函数，供 R03 的模拟登录和 mock handler 共用。
