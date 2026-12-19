# R02 接口客户端与 Mock - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- OpenAPI 3 约定 → orval 生成 `packages/api-client`（请求函数 + 类型 + TanStack Query 5 hooks）；Mock 用 MSW，handler 由 orval 根据 openapi.yaml 生成（AGENTS.md「技术栈」）
- `packages/api-client/openapi.yaml` 是接口约定的本地副本；`market-server` 建好前先在本仓库副本里起草，前端用 MSW mock 开发；生成的代码不要手改（AGENTS.md「接口约定（OpenAPI）」「注意事项」）
- 字段 camelCase、时间 ISO 8601 字符串、金额用十进制字符串、列表统一分页参数 `page`、`pageSize`（AGENTS.md「接口约定（OpenAPI）」）
- 所有请求都走 `packages/api-client`，页面不直接写 `fetch`、不手写请求和响应类型（AGENTS.md「架构与数据流」）
- 请求头 `Authorization: Bearer <Privy access token>`；mock 模式 `NEXT_PUBLIC_API_MOCK=true` 时 MSW 在浏览器拦截请求（AGENTS.md「架构与数据流」）
- 依赖方向 `apps/web → packages/api-client`，packages 之间不反向依赖；packages 不需要构建，`exports` 指向 `src/`（AGENTS.md「架构与数据流」）
- `QueryCache.onError` 统一用 sonner 弹 toast 并带重试按钮（AGENTS.md「架构与数据流」）
- 接口客户端的初始化放在 `apps/web/src/lib/`（AGENTS.md「目录结构（目标）」）
- 环境变量用 varlock 生成的 `ENV`，`NEXT_PUBLIC_*` 可直接读（AGENTS.md「环境变量（apps/web）」）
- 依赖版本通过 pnpm catalog 管理（AGENTS.md「技术栈」）
- 测试写法遵守 AGENTS.md「测试」；测试框架技术参考未规定，已确认用 Vitest + Testing Library + jsdom + Playwright

## 方案概述

1. **起草 openapi.yaml**：一次性把 R03～R09 需要的全部接口写进草稿（见下方「接口设计」），后续需求只在发现缺口时小改。
2. **orval 配置**（`packages/api-client/orval.config.ts`）：`client: 'react-query'`、`httpClient: 'fetch'`、`mode: 'tags-split'`，输出到 `src/generated/`；`override.mutator` 指向手写的 `src/custom-fetch.ts`；`mock.generators: [{ type: 'msw' }]`（需 `@faker-js/faker`，已确认新增）。
3. **custom-fetch**（手写，非生成）：拼接 base URL；通过模块级 `configureApiClient({ baseUrl, getAccessToken })` 接收 apps/web 注入的配置（避免 packages 依赖 Privy）；非 2xx 时解析错误体抛出 `ApiError`。
4. **有状态 mock**（手写，`src/mocks/`）：`store.ts` 维护分类、Agent、任务、结果、用户在用列表，读写 `localStorage`（键 `market-agent-web:mock-store:v1`，无数据时写入种子）；`handlers.ts` 调用 orval 生成的 `get*MockHandler(resolver)`，把每个接口的 resolver 接到 store；`matching.ts` 实现需求 4.1 的匹配与排序（仅用于演示）：只在发布任务产生新匹配、统计匹配数量时过滤上架状态；任务创建时把匹配到的 Agent ID 存进 store，`GET /tasks/{taskId}/matched-agents` 返回这份已建立的匹配（包括之后下架的 Agent），不再按上架状态重新过滤。当前用户由请求头 token 的 `sub` 决定（mock 不校验签名）；没有 token 访问需登录接口时返回 401。`auth.ts` 导出固定测试用户 `MOCK_USER`（`{ id, walletAddress, email }`，种子数据中部分 Agent 和任务属于该用户）、`createMockAccessToken(userId)`（生成不签名的 JWT 形式字符串 `<header>.<payload>.`，payload 含 `sub`）和 `readMockTokenSubject(token)`（解析失败返回 `null`）；R03 的模拟登录用前者生成 token，handler 用后者识别当前用户。
5. **apps/web 初始化**：`apps/web/src/lib/api-client.ts` 调用 `configureApiClient`；`apps/web/src/lib/msw.ts` 在 `ENV.NEXT_PUBLIC_API_MOCK` 为真时 `await import()` 动态加载 `@market-agent-web/api-client/mocks/browser` 并 `worker.start({ onUnhandledRequest: 'bypass' })`；`providers.tsx` 中的 `MockGate` 在 worker 启动完成前不渲染发请求的子树（显示全屏 loader）。`public/mockServiceWorker.js` 由 `msw init` 生成。
6. **QueryClient**：沿用 `apps/web/src/lib/query-client.ts`，`QueryCache.onError(error, query)` 弹 `toast.error(message, { action: { label: 'Retry', onClick: <重新执行该查询> } })`（实现见下文「apps/web 接入的细节」）；以下不弹 toast，由页面自己展示：401/403/404，以及 `meta.skipGlobalErrorToast === true` 的查询（如 R07 匹配数量）。
7. **测试基础设施（已确认）**：`apps/web/vitest.config.mts`（jsdom）+ `vitest.setup.ts`（启动 `msw/node` server，复用 `src/mocks/handlers.ts`，每个测试后重置 store）；`packages/api-client/vitest.config.ts`（node）；`apps/web/playwright.config.ts`（`webServer` 用 `next build && next start`，`NEXT_PUBLIC_API_MOCK=true`）。

## 涉及模块 / 文件

```text
packages/api-client/
├── package.json             # @market-agent-web/api-client；scripts: generate、check-types、test
├── openapi.yaml             # 接口草稿
├── orval.config.ts
├── vitest.config.ts
└── src/
    ├── custom-fetch.ts      # 手写：base URL、token、ApiError
    ├── api-error.ts         # 手写
    ├── generated/           # orval 生成，不手改；加入 biome files.includes 排除
    └── mocks/               # 手写
        ├── auth.ts          # MOCK_USER、createMockAccessToken、readMockTokenSubject
        ├── seed.ts
        ├── store.ts
        ├── matching.ts
        ├── handlers.ts
        ├── browser.ts       # setupWorker(...handlers)
        └── node.ts          # setupServer(...handlers)，测试用
apps/web/
├── public/mockServiceWorker.js
├── src/lib/api-client.ts
├── src/lib/msw.ts
├── src/lib/query-client.ts
├── src/components/providers.tsx
├── src/components/mock-gate.tsx   # MockGate（任务 5 实现时从 providers.tsx 拆出）
├── vitest.config.mts / vitest.setup.ts / playwright.config.ts   # vitest 配置用 .mts，见「测试基础设施的细节」
├── e2e/                           # Playwright 端到端测试
根目录：package.json（api:generate、test、test:e2e）、turbo.json（test 任务）、pnpm-workspace.yaml（catalog）、biome.json（排除 generated）
```

`package.json` 的 `exports`：`"."` → `src/generated/index.ts`（orval 生成的入口）、`"./custom-fetch"`、`"./api-error"`、`"./mocks/*"` → `src/mocks/*.ts`。生成代码提交到仓库（技术参考未规定，暂按提交，便于不跑 orval 也能构建）。

## 数据模型

（openapi.yaml `components.schemas`，字段 camelCase）

- `Category { id, name, tags: Tag[] }`；`Tag { id, name, categoryId }`
- `AgentSummary { id, name, category: { id, name }, tags: Tag[], description, payoutAddress, isFree, listedAt }`
- `AgentDetail = AgentSummary + { authorDescription, status: 'listed' | 'unlisted', ownedByMe: boolean, usedByMe: boolean }`（不含 `endpoint`）
- `OwnedAgent = AgentDetail + { endpoint }`（只在 `/me/agents*` 返回）
- `AgentInput { name, categoryId, tagIds: string[], description, authorDescription, endpoint, payoutAddress, isFree }`
- `TaskStatus = 'pending_match' | 'matched' | 'in_progress' | 'completed' | 'closed'`
- `Task { id, title, category: { id, name }, tags: Tag[], description, budget: string, deadline: string | null (format: date), status: TaskStatus, createdAt, ownedByMe: boolean, finalResultId: string | null }`
- `TaskInput { title, categoryId, tagIds, description, budget, deadline? }`
- `TaskResult { id, taskId, agent: { id, name }, submittedAt, contentType: 'text' | 'link' | 'image', content: string, isFinal: boolean }`
- `Page<T> { items: T[], total, page, pageSize }`
- `Error { code, message, fieldErrors?: { field, message }[] }`

## 接口设计

路径前缀 `/api/v1`（已确认，后续与 `market-server` 对齐）。「需登录」= 必须带 Bearer token，否则 401。「可选登录」= 带 token 时返回 `ownedByMe` / `usedByMe` 等个人字段。

| 方法 | 路径 | 鉴权 | 说明 | 使用方 |
|---|---|---|---|---|
| GET | `/categories` | 无 | 全部分类及其 Tag；**不分页的例外**（分类表很小），返回数组而非 `Page<T>` | R04、R06、R07 |
| GET | `/agents` | 可选 | 已上架 Agent 列表；查询参数 `categoryId`、`tagIds`（逗号分隔，AND 语义）、`freeOnly`、`keyword`、`page`、`pageSize` | R04 |
| GET | `/agents/{agentId}` | 可选 | Agent 详情（无 endpoint）；已下架时非作者 404 | R05 |
| POST | `/agents` | 需登录 | 上传 Agent，直接上架，返回 `OwnedAgent` | R06 |
| PATCH | `/agents/{agentId}` | 需登录（作者） | 编辑，body 为 `AgentInput`，非作者 403 | R06 |
| PATCH | `/agents/{agentId}/status` | 需登录（作者） | body `{ status: 'listed' \| 'unlisted' }` | R09 |
| GET | `/agents/matching-count` | 无 | 查询参数 `categoryId`、`tagIds`，返回 `{ count }` | R07 |
| GET | `/me/agents` | 需登录 | 我上传的 Agent（含 endpoint、status），分页 | R09 |
| GET | `/me/agents/{agentId}` | 需登录（作者） | 编辑用，含 endpoint | R06 |
| GET | `/me/used-agents` | 需登录 | 我在用的 Agent，分页，返回 `AgentDetail` | R09 |
| PUT | `/me/used-agents/{agentId}` | 需登录 | 幂等添加；仅免费且上架的 Agent，否则 409 | R05 |
| DELETE | `/me/used-agents/{agentId}` | 需登录 | 幂等移除 | R09 |
| POST | `/tasks` | 需登录 | 发布任务，返回 `Task` | R07 |
| GET | `/tasks/{taskId}` | 可选 | 任务详情 | R08 |
| GET | `/tasks/{taskId}/matched-agents` | 可选 | 已建立的匹配（含之后下架的 Agent），分页，按 4.1 排序 | R08 |
| GET | `/tasks/{taskId}/results` | 需登录（发布者） | 交付结果，分页；非发布者 403 | R08 |
| POST | `/tasks/{taskId}/results/{resultId}/select-final` | 需登录（发布者） | 选定最终结果，任务变 `completed`；已完成再调用返回 409 | R08 |
| GET | `/me/tasks` | 需登录 | 我发布的任务；查询参数 `status`（可选）、分页 | R09 |

## 关键流程

```mermaid
sequenceDiagram
  participant P as 页面组件
  participant H as orval hook
  participant F as custom-fetch
  participant M as MSW（mock 模式）
  participant S as market-server
  P->>H: useListAgents(params)
  H->>F: customFetch(url, init)
  F->>F: baseUrl + getAccessToken()
  alt NEXT_PUBLIC_API_MOCK=true
    F->>M: fetch（被 worker 拦截）
    M->>M: store 读写 + matching
    M-->>F: JSON
  else
    F->>S: fetch
    S-->>F: JSON / Error
  end
  F-->>H: data 或 throw ApiError
  H-->>P: query 状态
```

## 异常与边界情况

- 非 JSON 错误体（如网关 502 HTML）：`ApiError` 的 `code` 为 `http_<status>`，`message` 用通用文案。
- 网络错误（fetch reject）：包装为 `ApiError { status: 0, code: 'network_error' }`。
- `localStorage` 不可用或数据损坏（JSON 解析失败、版本键不匹配）：丢弃并重新写入种子数据。
- mock 模式下 MSW 启动失败：显示错误信息而不是静默请求真实后端。
- `tagIds` 为空字符串时视为未筛选。

## 风险与取舍

- 新增依赖：`orval`、`msw`（AGENTS.md 已列出）；`@faker-js/faker`（orval mock 生成需要，AGENTS.md 未列出，已获同意）；测试依赖 `vitest`、`@testing-library/react`、`@testing-library/user-event`、`jsdom`、`@playwright/test`（技术参考未规定，已获同意）；任务 6 另外显式安装了两个必需的 peer 依赖：`vite`（vitest 5 把 vite 改为 peer 依赖）和 `@testing-library/dom`（@testing-library/react 16 的 peer 依赖），没有其他新增依赖（不需要 `@vitejs/plugin-react`、`vite-tsconfig-paths`、`@testing-library/jest-dom`）。
- 有状态 mock resolver 是手写代码，接口变更时需要同步维护；好处是能演示完整流程。mock 中的匹配逻辑只用于演示，真实结果以后端为准。
- 生成代码提交进仓库会增加 diff 体积；换来的是 CI / 新人不需要先跑生成。
- **msw 固定在 2.x**（任务 1 实现时确定）：msw 最新版为 3.x，3.0 把 `http`、`HttpResponse` 等从包根移到 `msw/http` 等子入口；orval 8.54 生成的 MSW handler 仍从包根 `msw` 导入，用 3.x 会导致生成代码无法编译。因此 catalog 用 `msw: ^2.15.0`、`orval: ^8.54.0`、`@faker-js/faker: ^10.6.0`；以后 orval 支持 msw 3 再升级。
- **不允许 msw 的 postinstall**（任务 1 实现时确定）：pnpm 默认拦截依赖的构建脚本，未声明时 `pnpm install` 报 `ERR_PNPM_IGNORED_BUILDS`。msw 的 postinstall 只用于按 `msw.workerDirectory` 同步 `mockServiceWorker.js`，在 `pnpm-workspace.yaml` 的 `allowBuilds` 里设为 `msw: false`，不执行第三方脚本；`apps/web/public/mockServiceWorker.js` 由任务 5 的 `msw init` 生成并提交，升级 msw 时重新运行 `msw init`。
- **`check-types` 脚本在任务 3.1 加入**（任务 1 实现时确定）：任务 1 只建骨架，包内还没有 `.ts` 源文件，`tsc --noEmit` 会报 TS18003（No inputs were found），导致根目录 `pnpm check-types` 失败；所以等第一个源文件（`src/api-error.ts`）出现时再加 `check-types` 脚本。
- 接口通用格式（前缀、分页响应、错误体、枚举写法、ID 类型）已按本设计确认；`market-server` 建好后若有出入，需要改 openapi.yaml 并重新生成。
- **openapi.yaml 的细节**（任务 2 实现时确定，均为本设计已有约定的具体写法）：
  - 使用 OpenAPI 3.0.3；`/api/v1` 前缀直接写在每个 path 里（orval 默认不拼接 `servers` 的 URL，这样生成的请求路径和 MSW handler 路径都带前缀，base URL 只由 `configureApiClient` 提供）。
  - 「可选登录」写成 `security: [{}, {bearerAuth: []}]`，「需登录」写成 `security: [{bearerAuth: []}]`，无鉴权的接口不写 `security`。
  - `PUT` / `DELETE /me/used-agents/{agentId}` 成功返回 `204`（无响应体），前端自行把 `usedByMe` 置为 true / false；其余写接口返回更新后的资源（`POST` 返回 `201`）。
  - 分页响应用 `allOf: [PageMeta, { items }]` 定义为 `AgentSummaryPage`、`AgentDetailPage`、`OwnedAgentPage`、`TaskPage`、`TaskResultPage`；`AgentDetail`、`OwnedAgent` 用 `allOf` 在 `AgentSummary` 上扩展。
  - `tagIds` 查询参数为 `style: form, explode: false` 的字符串数组；orval 8.54 的 fetch 客户端用 `String(array)` 再经 `URLSearchParams` 序列化，逗号会被编码成 `%2C`（实际发出 `tagIds=a%2Cb`）。openapi.yaml 中写明服务端和 mock 必须先百分号解码再按逗号拆分（mock 用 `URL.searchParams.get` 即已解码，W5 CR 时用 msw 2.15 验证）。
  - `/agents/matching-count` 必须写在 `/agents/{agentId}` 之前：orval 按 path 顺序生成 MSW handler，顺序反了会被 `:agentId` 抢先匹配（任务 4.4 组装 handler 时也要保持这个顺序）。
  - `AgentInput`、`TaskInput` 写明长度、数量、格式约束（与 R06、R07 一致），只作为文档和后端实现依据；`budget` 的「大于 0」无法用正则简单表达，写在 description 里。响应 schema 不加 `pattern`，避免 orval 生成的 faker 默认数据出错。
- **custom-fetch 的细节**（任务 3.1 实现时确定，均为本设计已有约定的具体写法）：
  - mutator 签名为 `customFetch<T>(url: string, init?: RequestInit): Promise<T>`，成功时直接返回响应体（204/205 或空响应体返回 `undefined`）。orval 8.54 的 fetch 客户端默认把返回值包成 `{ data, status, headers }`，任务 3.2 的 `orval.config.ts` 须设 `override.fetch.includeHttpResponseReturnType: false`，生成函数的返回类型才是裸响应体（已在临时目录用 orval 8.54 试跑确认）。
  - `custom-fetch.ts` 同时导出 `ErrorType<T> = ApiError` 和 `BodyType<T> = T`：orval 检测到 mutator 文件导出这两个类型时，生成 hooks 的 `TError` 默认为 `ApiError`（试跑确认）。
  - `Authorization` 只在 `getAccessToken()` 返回非空值、且调用方没有自带该请求头时添加；`baseUrl` 去掉末尾斜杠后与生成的 `/api/v1/...` 路径直接拼接，未配置时为相对路径。
  - 请求被 `AbortSignal` 主动取消时原样抛出 `AbortError`（不包装为 `network_error`），以免 TanStack Query 取消查询时被当作失败弹 toast。读取响应体期间被取消同样原样抛出（W5 CR 补充）。
  - 2xx 响应头已到达、读取响应体时连接中断，同样包装为 `ApiError { status: 0, code: 'network_error' }`；非 2xx 响应体读取失败（非取消）按空响应体处理，抛 `http_<status>`（W5 CR 补充）。
  - `configureApiClient` 按字段增量更新：省略的字段保留当前值。R03 的 `api-auth-bridge` 只传 `getAccessToken`，不会把 `lib/api-client.ts` 设置的 `baseUrl` 重置为相对路径（W5 CR 补充）；恢复默认用 `resetApiClientConfig()`。
  - 错误体是 JSON 但缺少字符串类型的 `code` / `message` 时，按非 JSON 错误体处理（`code` 为 `http_<status>`）；`fieldErrors` 中结构不合法的项被丢弃。2xx 响应体不是合法 JSON 时抛出 `ApiError { code: 'invalid_response' }`。
  - 另导出 `resetApiClientConfig()`（测试恢复默认配置）和 `isApiError()` 类型守卫。
- **orval 配置的细节**（任务 3.2 实现时确定，均为本设计已有约定的具体写法）：
  - 用 `output.workspace: './src/generated/'`，`target: './endpoints'`、`schemas: './model'`：orval 在 workspace 根生成 `src/generated/index.ts`，同时 re-export 全部请求函数/hooks（`endpoints/<tag>/<tag>.ts`）和类型（`model/`），即 `exports["."]` 指向的入口；该入口不导出任何 `*.msw.ts`，所以 `msw`、`@faker-js/faker` 不会经由主入口进入 bundle。workspace 下的相对路径以 workspace 为基准，`override.mutator.path` 因此写 `../custom-fetch.ts`。
  - MSW handler 生成在 `src/generated/endpoints/<tag>/<tag>.msw.ts`（`get<OperationId>MockHandler(resolver)`），`mock.indexMockFiles: true` 另生成 `endpoints/index.msw.ts`（按 tag 汇总的 `get<Tag>Mock()`）；任务 4.4 的 `handlers.ts` 直接从各 `*.msw.ts` 导入单个 handler 工厂。
  - `clean: true` 只清空 `endpoints/` 和 `model/`，`src/generated/index.ts` 每次重新生成；连续运行两次 `pnpm api:generate` 产物逐字节一致（已核对）。生成代码由 biome 排除，不做格式化。
  - 生成的 hooks 从 `@tanstack/react-query` 导入，所以 `@tanstack/react-query` 作为 api-client 的 `peerDependencies`（同时放 `devDependencies` 供本包类型检查），版本放进 pnpm catalog（`^5.108.7`，即 apps/web 已在用的版本，apps/web 改为 `catalog:`）；pnpm 解析到与 apps/web 同一份安装，不会出现两个 QueryClient 上下文。这不是新增第三方依赖，只是把已有依赖声明到使用它的包上。
- **mock 登录与种子数据的细节**（任务 4.1 实现时确定，均为本设计已有约定的具体写法）：
  - `auth.ts`：`MOCK_USER` 为冻结对象（`id` `60000000-0000-4000-8000-000000000001`、钱包地址 `0x7e57…0001`、邮箱 `test.user@example.com`）；mock token 的 header 为 `{ alg: 'none', typ: 'JWT' }`，payload 为 `{ iss: 'market-agent-web-mock', sub }`，base64url 编码（UTF-8 安全，浏览器和 Node 都用 `btoa`/`atob`），不含时间戳，同一用户每次生成相同 token。`readMockTokenSubject` 要求恰好 3 段、payload 是 JSON 对象且 `sub` 为非空字符串，否则返回 `null`（不抛错）。
  - `seed.ts` 保存「记录」而不是接口响应：同时导出记录类型 `MockAgentRecord`（含 `ownerId`、`endpoint`、`status`）、`MockTaskRecord`（含 `ownerId`、`matchedAgentIds`）、`MockTaskResultRecord`（只存 `agentId`）、`MockUsedAgentRecord`（`userId`、`agentId`、`addedAt`）和 `MockDatabase`（另含 `categories: Category[]`），供任务 4.2 的 store 使用。`ownedByMe`、`usedByMe`、`isFinal`、`category`/`tags`/`agent` 的展开由任务 4.4 的 handler 读取时按当前用户和记录计算。
  - `createSeedDatabase()` 每次返回一份新对象（store 可以直接修改，`resetStore()` 重新调用即可）。ID 是固定的 v4 格式 UUID（前 8 位按类型区分：分类 `10000000`、Tag `20000000`、Agent `30000000`、任务 `40000000`、结果 `50000000`、用户 `60000000`），时间是固定值，测试可以直接断言。Agent 的 `listedAt` 从 2026-11-27T09:00Z 起按定义顺序依次早 7 小时，全部早于最早的种子任务（2026-11-28），使「Agent 上架 → 任务发布并建立匹配 → 提交结果」的时间先后自洽（W6 批次测试发现原先的上架时间晚于任务创建和结果提交时间，已修正）。
  - 内容（英文，符合 R04 已确认的「自拟示例数据」）：4 个分类（Copywriting、Design、Development、Data Analysis）各 8 个 Tag；34 个 Agent，其中 32 个已上架（免费、付费都有）、2 个已下架；`MOCK_USER` 拥有 5 个（4 个上架、1 个下架）。5 个任务覆盖全部 5 种状态，`MOCK_USER` 发布其中 3 个：`in_progress`（3 条结果，text / link / image，匹配中含 `MOCK_USER` 已下架的 Agent，用于演示需求 3.4 / R09-AC4）、`completed`（2 条结果，已选定最终结果）、`pending_match`（没有 Agent 覆盖全部 Tag）；其他用户发布 `matched`、`closed` 各 1 个。`MOCK_USER` 的在用列表预置 2 个免费上架 Agent。
  - 种子任务的 `matchedAgentIds` 在 `seed.ts` 中按 Agent key 显式列出，与种子 Agent 的分类、Tag 满足需求 4.1（发布时的匹配集合，含之后下架的 Agent），实现时已用临时脚本逐个核对；任务 4.3 的 `matching.ts` 完成后，任务 7 可以补一条「种子匹配与 `matching.ts` 结果一致」的测试。
  - 种子字段满足 `AgentInput` / `TaskInput` 的长度、数量、格式约束（名称、描述长度，Tag 数量且属于所选分类，`https://` endpoint，EVM 地址，预算格式），R06 编辑种子 Agent 时不会因种子数据本身不合法而无法保存。
  - 图片结果使用 `https://picsum.photos/seed/<固定种子>/<宽>/<高>` 的外部 URL（R08 已确认用 `<Image unoptimized>` 加载任意域名）；离线时加载失败，由 R08 的「Image failed to load」占位处理，R08 端到端测试若需离线运行，需拦截该域名或改为本地图片。
- **store 的细节**（任务 4.2 实现时确定，均为本设计已有约定的具体写法）：
  - `store.ts` 导出工厂 `createMockStore({ storage? })` 和基于默认实例的 `readStore(reader)`、`updateStore(mutator)`、`resetStore()`，以及 `MOCK_STORE_STORAGE_KEY`（`market-agent-web:mock-store:v1`）、`MOCK_STORE_VERSION`（1）。任务 4.4 的 handler 只用默认实例；任务 7 的 store 测试用工厂传入内存实现的 `storage`，再用同一 `storage` 新建一个 store 模拟「刷新页面后重新加载」。
  - 保存格式为 `{ version: 1, data: MockDatabase }`。数据在第一次读写时才加载（导入模块不访问存储，SSR 安全）；之后缓存在内存，不再重新读 `localStorage`（多个标签页同时写时后写者覆盖，mock 演示可接受）。
  - 损坏判定：JSON 解析失败、`version` 不等于 1、`data` 缺少任一张表或不是数组、记录缺少 handler 依赖的字符串字段或数组字段（如 Agent 的 `tagIds`、任务的 `matchedAgentIds`）。只做结构检查，不校验取值；损坏时丢弃并重新写入种子。
  - `updateStore` 在 `structuredClone` 出的副本上执行 `mutator`，正常返回后才替换并持久化；`mutator` 抛出（如 handler 抛出 `HttpResponse.json(<Error>, { status })`）时不保留任何修改，异常原样抛出，所以 handler 可以边校验边修改。
  - 默认实例只在有 `window` 时用 `window.localStorage`：Node 25+ 有全局 `localStorage`，但没有 `--localstorage-file` 时访问会打印 ExperimentalWarning 并得到 `undefined`，因此 Node 测试环境（`msw/node`）只保存在内存里，jsdom 环境用 jsdom 的 `localStorage`。读写 `localStorage` 抛错（`SecurityError`、超出配额）时退回纯内存，不影响本次操作。
- **匹配的细节**（任务 4.3 实现时确定，均为本设计已有约定的具体写法）：
  - `matching.ts` 只有纯函数，不读写 store：`isAgentMatch(agent, { categoryId, tagIds })`（上架、同分类、覆盖任务全部 Tag）、`countExtraTags(agent, taskTagIds)`（Agent 有而任务没要求的 Tag 数，重复 Tag 只算一次）、`sortMatchedAgents(agents, taskTagIds)`（只排序不过滤，供 `GET /tasks/{taskId}/matched-agents` 对已建立的匹配排序，含已下架的 Agent）、`findMatchingAgents(agents, criteria)`（过滤后排序，供 `POST /tasks` 建立 `matchedAgentIds`）、`countMatchingAgents(agents, criteria)`（供 `GET /agents/matching-count`）。函数对 Agent 类型泛型，传入完整记录时返回完整记录；不修改传入的数组。
  - 排序：多余 Tag 数升序 → `listedAt` 从新到旧 → 两者都相同时按 ID 码点升序（保证分页顺序稳定）；`listedAt` 无法解析时当作最早。任务 `tagIds` 为空时，同分类的上架 Agent 全部匹配（与「`tagIds` 为空字符串时视为未筛选」一致）。
- **handler 的细节**（任务 4.4 实现时确定，均为本设计已有约定的具体写法）：
  - 文件拆分：除 `handlers.ts`、`browser.ts`、`node.ts` 外，另加 3 个手写辅助文件，避免 `handlers.ts` 过长：`request.ts`（识别当前用户、抛出错误响应、解析查询参数与分页、按时间排序的比较函数）、`serialize.ts`（记录 → 接口响应，计算 `ownedByMe`、`usedByMe`、`isFinal`，展开分类、Tag、Agent 名称）、`validation.ts`（`AgentInput`、`TaskInput`、`AgentStatusInput` 的校验）。只有 `request.ts`、`handlers.ts`、`browser.ts`、`node.ts` 导入 msw；`auth.ts`、`seed.ts`、`store.ts`、`matching.ts` 仍不导入 msw/@faker-js。`browser.ts` 导出 `worker`，`node.ts` 导出 `server`，`handlers.ts` 导出 `handlers`（18 个，顺序与 openapi.yaml 一致，`/agents/matching-count` 在 `/agents/:agentId` 之前）。
  - 鉴权：从 `Authorization: Bearer <token>` 用 `readMockTokenSubject` 取 `sub`。「需登录」接口没有请求头、格式不对或 token 无法解析时 401；「可选登录」接口同样情况按未登录处理（openapi.yaml 中这些接口没有 401 响应）。资源不存在 404 先于不是作者/发布者 403；已下架的 Agent 在 `GET /agents/{agentId}` 对非作者返回 404，但 `PATCH`、`GET /me/agents/{agentId}` 对非作者仍返回 403（与 R06 编辑页「403 显示无权限」一致）。
  - 错误体：`{ code, message, fieldErrors? }`，`code` 为 `validation_failed`（400）、`unauthorized`、`forbidden`、`not_found`、`conflict`，`message` 为英文（与界面语言一致）。查询参数错误的 `field` 用参数名（如 `pageSize`）。
  - 查询参数：`page` 默认 1、`pageSize` 默认 20 且最大 100，非正整数或超出范围 400；页码超出范围返回空 `items`，`total` 不变。`freeOnly` 只接受 `true`/`false`。`keyword` 去掉首尾空白后为空视为不搜索，按名称和描述不区分大小写匹配，超过 100 字符 400。`categoryId` 不存在时返回空列表（不报错）。`tagIds` 用 `URL.searchParams.get`（已解码）按逗号拆分，空项忽略、重复只算一个。`GET /agents/matching-count` 缺 `categoryId` 或 `tagIds` 不是 1～5 个时 400。`GET /me/tasks` 的 `status` 不是合法枚举时 400。
  - 排序：`GET /agents` 按 `listedAt` 从新到旧（需求未规定市场排序，R04 按后端默认顺序展示）；`GET /me/agents` 按创建时间从新到旧，记录没有创建时间字段，所以新上传的 Agent 用 `unshift` 放在数组最前面，种子数据本身也是新的在前；`GET /me/used-agents` 按 `addedAt`、`GET /tasks/{taskId}/results` 按 `submittedAt`、`GET /me/tasks` 按 `createdAt` 从新到旧；时间相同都按 ID 码点升序，保证分页稳定。`GET /tasks/{taskId}/matched-agents` 用 `sortMatchedAgents` 对已建立的匹配排序，不按上架状态过滤。
  - 写操作：请求体按 openapi.yaml 的约束校验（长度按去掉首尾空白后的码点计数，保存去掉首尾空白后的文本；`endpoint`、`payoutAddress`、`budget`、`deadline` 不去空白；Tag 必须属于所选分类且不重复；`budget` 大于 0；`deadline` 可省略或为 `null`，不能早于 UTC−12 的当前日期），不合法时 400 并带全部字段错误；请求体不是 JSON 对象时 400（`field` 为 `body`）。`POST /agents` 直接上架，`listedAt` 为当前时间；`PATCH /agents/{agentId}` 替换 `AgentInput` 全部字段，不改 `listedAt`；`PATCH .../status` 从下架改为上架时更新 `listedAt`，重复设置为当前状态不改变任何字段。`PUT /me/used-agents/{agentId}`：不存在 404，已添加直接 204（即使之后被下架），否则付费或已下架 409；`DELETE` 总是 204。`POST /tasks` 用 `findMatchingAgents` 建立 `matchedAgentIds`，有匹配为 `matched`，否则 `pending_match`（R08 任务 5.3 的「新任务自动生成示例结果」不在本任务）。`POST .../select-final`：结果不存在或不属于该任务 404，任务已 `completed`/`closed` 409，成功后任务变 `completed`。
  - 新记录的 ID 用 `crypto.getRandomValues` 生成 v4 格式 UUID，不用 `crypto.randomUUID`（后者只在安全上下文可用，通过局域网 IP 打开 mock 演示时不存在）。
  - msw 2.15 在 Node 中创建 `CookieStore` 时会访问全局 `localStorage`，Node 25+ 因此打印一次 ExperimentalWarning（与本包 store 无关，store 已按 `typeof window` 判断）；任务 6 的 Vitest 配置如需消除，可在 node 环境的测试里传 `--localstorage-file` 或忽略该警告。
- **apps/web 接入的细节**（任务 5 实现时确定，均为本设计已有约定的具体写法）：
  - `lib/api-client.ts` 导出 `setupApiClient()`，在 `providers.tsx` 模块顶层调用一次：`configureApiClient({ baseUrl: ENV.NEXT_PUBLIC_API_URL, getAccessToken: () => null })`。mock 模式也用同一个 `baseUrl`，生成的 handler 按 `*/api/v1/...` 匹配任意域名，Service Worker 能拦截跨域请求（已用 mock 模式生产构建在 Chrome 中验证）。
  - `lib/msw.ts` 导出 `isApiMockEnabled()`（读 `ENV.NEXT_PUBLIC_API_MOCK`，varlock 构建时静态替换）和 `startMockServiceWorker()`：`await import('@market-agent-web/api-client/mocks/browser')` 后 `worker.start({ onUnhandledRequest: 'bypass', serviceWorker: { url: '/mockServiceWorker.js' } })`；重复调用返回同一个 Promise（React 严格模式下 effect 执行两次），失败时清除缓存以便重试。
  - `MockGate` 放在 `components/mock-gate.tsx`，在 `QueryClientProvider` 内包住 `children`（含 Header）。非 mock 模式直接渲染子树；mock 模式在 worker 启动前显示全屏 loader（`role="status"`，屏幕阅读器文案「Starting mock API…」），失败时显示错误信息和「Reload」按钮（`role="alert"`），不渲染子树，避免请求漏到真实后端。mock 模式下页面主体因此不做服务端渲染（只渲染 loader），真实模式不受影响。
  - `public/mockServiceWorker.js` 用 `pnpm --filter @market-agent-web/api-client exec msw init ../../apps/web/public --no-save` 生成（不往 `package.json` 写 `msw.workerDirectory`，与「不允许 msw 的 postinstall」一致），并在 `biome.json` 的 `files.includes` 排除该文件（第三方生成代码，与 `src/generated` 同样处理）。
  - `QueryCache.onError`：`meta.skipGlobalErrorToast === true` 或 `ApiError` 状态为 401/403/404 时不弹；toast 的 `id` 用 `query.queryHash`，同一查询反复失败时替换而不堆叠；「Retry」按 `query.queryHash` 从 QueryCache 取出当前查询，直接调用 `query.fetch(undefined, { cancelRefetch: true })`（查询已被回收或 `queryFn` 为 `skipToken` 时不请求）；不用 `queryClient.refetchQueries`，因为它会跳过观察者全部 `enabled: false` 的查询，组件用 `enabled: false` + 手动 `refetch()` 的查询失败后点 Retry 会没有反应（W5 CR 修正）。`meta` 的类型通过在 `query-client.ts` 中扩展 `@tanstack/react-query` 的 `Register.queryMeta` 声明，R07 写 `meta: { skipGlobalErrorToast: true }` 有类型检查。
  - `apps/web/tsconfig.json` 的 `target` 从 `ES2017` 改为 `ES2022`：apps/web 类型检查时会编译 api-client 的源码（`exports` 指向 `src/`），`mocks/request.ts` 的具名捕获组（Ultracite 的 `useNamedCaptureGroup` 要求）在 ES2018 以下报 TS1503。该项只影响类型检查（`noEmit: true`），实际产物由 Next.js 的 SWC 按 browserslist 编译，Next.js 对 `target` 只是建议值。修改后要删除 `apps/web/tsconfig.tsbuildinfo`，否则增量缓存仍报旧错误。
  - 已核对：`NEXT_PUBLIC_API_MOCK=false` 生产构建时首页加载的 chunk 中不含 msw（msw 只在单独的懒加载 chunk 中）；`=true` 时页面先显示 loader，MSW 启动后渲染页面，`/api/v1/categories` 由 mock 返回 200、`/api/v1/me/agents` 返回 401。
- **测试基础设施的细节**（任务 6 实现时确定，均为本设计已有约定的具体写法）：
  - 版本：`vitest` 5.1、`vite` 8.4、`jsdom` 31.3、`@testing-library/react` 16.3、`@testing-library/dom` 10.4、`@testing-library/user-event` 14.6、`@playwright/test` 1.66，全部放进 pnpm catalog，用到的包写 `catalog:`。
  - `packages/api-client/vitest.config.ts`：`environment: 'node'`，`include: src/**/*.test.ts`；`execArgv: ['--no-experimental-webstorage']` 关闭 Node 的 Web Storage，消除 msw 创建 `CookieStore` 时访问全局 `localStorage` 打印的 ExperimentalWarning（mock store 在没有 `window` 时本来就只用内存）。测试文件需要 MSW 时自行 `server.listen()`，`afterEach` 里 `server.resetHandlers()` + `resetStore()`。
  - `apps/web/vitest.config.mts`：用 `.mts` 而不是 `.ts`，因为 `apps/web/package.json` 没有 `"type": "module"`，Vite 8 用 `.ts` 加载 ESM 配置会打印 `configLoader: 'native'` 弃用警告；为此 `apps/web/tsconfig.json` 的 `include` 加了 `**/*.mts`。`environment: 'jsdom'`，`include: src/**/*.test.{ts,tsx}`，`resolve.tsconfigPaths: true`（Vite 8 内置，解析 `@/*`）；JSX 由 Vite 内置的 oxc 按自动运行时编译，不需要 React 插件。
  - `apps/web/vitest.setup.ts`：`beforeAll` 启动 `@market-agent-web/api-client/mocks/node` 的 `server`（`onUnhandledRequest: 'error'`，漏配的请求直接失败）；`beforeEach` 用 `configureApiClient({ baseUrl: 'http://localhost:8080' })`（jsdom 下请求走 Node 的 fetch，只接受绝对地址；handler 按 `*/api/v1/...` 匹配任意域名）；`afterEach` 依次 `cleanup()`（未开启 Vitest globals，Testing Library 不会自动清理）、`server.resetHandlers()`、`resetStore()`、`resetApiClientConfig()`。测试不读 `@/env`：`ENV` 依赖 varlock 运行时注入，任务 7 要测依赖 `ENV` 的模块时用 `vi.mock('@/env')` 或 `vi.mock('@/lib/msw')`。
  - `apps/web/playwright.config.ts`：`testDir: './e2e'`，只跑 chromium；`webServer` 为 `pnpm exec next build && pnpm exec next start --port 3100`，`env: { NEXT_PUBLIC_API_MOCK: 'true', NEXT_PUBLIC_API_URL: 'http://api.e2e.test' }`（地址放在 `e2e/constants.ts`，`.test` 保留域名不会被解析，请求有响应即说明由 Service Worker 回答），`reuseExistingServer: false`（避免复用非 mock 模式的服务），端口 3100 避开 `pnpm dev:web` 的 3001。注意它会把 mock 模式的生产构建写进 `apps/web/.next`，之后手动 `next start` 前需要重新构建。首次运行前需 `pnpm --filter web exec playwright install chromium` 下载浏览器。
  - 脚本：根 `test` = `turbo run test`，`test:e2e` = `pnpm --filter web test:e2e`（端到端自己构建，不走 turbo 缓存）；`apps/web` 的 `test` = `vitest run`、`test:e2e` = `playwright test`；`packages/api-client` 的 `test` = `vitest run`。`turbo.json` 的 `test` 用 Turborepo 推荐的 transit 节点写法（`transit: { dependsOn: ['^transit'] }`，`test: { dependsOn: ['transit'], outputs: [] }`）：依赖包源码变化会让下游包的测试缓存失效，各包测试又能并行执行。
  - `.gitignore` 增加 `test-results/`、`playwright-report/`、`blob-report/`、`playwright/.cache/`；`biome.json` 的 `files.includes` 同样排除前三个目录（Biome 的 `vcs.useIgnoreFile` 关闭，不读 `.gitignore`）。
  - 冒烟测试（证明基础设施可用，任务 7 再写正式测试）：`packages/api-client/src/mocks/node.test.ts`（生成的请求函数经 `msw/node` 拿到种子分类、需登录接口无 token 返回 401）；`apps/web/src/test/mock-api.test.tsx`（用生成的 `useListCategories` hook 渲染组件并从 mock 拿到分类名、`listMyAgents()` 抛出 401 `ApiError`）；`apps/web/src/test/providers.test.tsx`（加载 `Providers` 模块后生成的请求函数发往 `ENV.NEXT_PUBLIC_API_URL`，`vi.mock('@/env')` 注入与 setup 不同的地址，`vi.resetModules()` 后重新导入以排除 setup 配置的干扰）；`apps/web/src/test/query-client.test.tsx`（观察者全部 `enabled: false` 的查询失败后点击 toast 的 Retry 能重新请求）；`apps/web/e2e/mock-api.spec.ts`（mock 模式生产构建下 `MockGate` 放行页面、浏览器里发往构建时配置的 API 地址 `http://api.e2e.test/api/v1/categories` 由 Service Worker 返回 200）。目前还没有页面发请求，页面级的端到端测试随 R04 起各页面补充。
