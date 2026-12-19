# R02 接口客户端与 Mock - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 建立 packages/api-client 包骨架
  - 说明：`package.json`（名称、`exports`）、`tsconfig.json`（继承 `@market-agent-web/config`）；catalog 中加入 `orval`、`msw`、`@faker-js/faker`（已确认）；`biome.json` 排除 `packages/api-client/src/generated`（`generate` 与根 `api:generate` 脚本挪到任务 3.2，与 `orval.config.ts` 一起加，避免出现必然失败的命令）
  - 对应验收标准：R02-AC1
  - 测试：pnpm install --frozen-lockfile、pnpm check、turbo run check-types --force、pnpm --filter @market-agent-web/api-client exec orval --version（8.54.0）及 msw 2.15.0 / @faker-js/faker 10.6.0 包根导入检查（项目尚无单元测试框架，任务 6 引入），通过（第 1 轮）
- [✅] 2. 起草 openapi.yaml
  - 说明：按 design.md「数据模型」「接口设计」写全部 schemas 与 paths，含错误响应、分页参数与分页响应
  - 对应验收标准：R02-AC1、R02-AC3
  - 测试：@scalar/openapi-parser validate/dereference（OpenAPI 3.0 合法、引用全部可解析）；结构检查脚本核对 design.md「接口设计」18 个接口（路径带 /api/v1、鉴权写法、需登录接口带 401、路径参数、列表接口带 page/pageSize）、字段与查询参数 camelCase、*At 为 date-time、deadline 为 date、budget 为字符串、matching-count 在 {agentId} 之前；临时目录试跑 orval 8.54.0（react-query + fetch + mock）生成成功，生成的 model 与 *.msw.ts 用 tsc --strict 类型检查通过（试跑产物已删除）；pnpm check、git diff --check，通过（第 1 轮）
- [✅] 3. 编写 custom-fetch 与 ApiError，配置 orval 并生成代码
  - [✅] 3.1 `src/api-error.ts`、`src/custom-fetch.ts`（`configureApiClient`、base URL、Bearer token、错误解析）；`package.json` 加 `check-types` 脚本（`tsc --noEmit`，任务 1 时包内无源文件，见 design.md「风险与取舍」）
    - 测试：pnpm check、turbo run check-types --force（api-client、ui、web）、临时脚本用 node 26 直接运行 custom-fetch 15 项行为检查（相对路径与 baseUrl 去末尾斜杠拼接、有/无/空 token 与调用方自带 Authorization、204 与空响应体、2xx 非 JSON 抛 invalid_response、JSON 错误体与 fieldErrors 过滤、非 JSON 错误体 http_<status>、缺字符串 code 按非 JSON 处理、网络错误 status 0/network_error 带 cause、主动取消原样抛 AbortError、resetApiClientConfig；项目尚无单元测试框架，任务 6 引入，脚本已删除）、git diff --check，通过（第 1 轮）
  - [✅] 3.2 `orval.config.ts`（react-query + fetch + mutator + msw 生成器）；`package.json` 加 `generate` 脚本（`orval --config ./orval.config.ts`），根 `package.json` 加 `api:generate`（`pnpm --filter @market-agent-web/api-client generate`）；运行 `pnpm api:generate`，提交生成代码
    - 测试：pnpm install --frozen-lockfile、pnpm api:generate（orval 8.54.0 生成成功，重新生成与已有产物逐字节一致，54 个文件，18 个 MSW handler 工厂，`/agents/matching-count` handler 生成在 `/agents/:agentId` 之前）、pnpm check（76 个文件 0 错误，仅 apps/fumadocs 既有 4 warning、2 info）、turbo run check-types --force（api-client 含生成代码、ui、web）、临时类型冒烟检查（生成函数返回裸响应体 `AgentSummaryPage`、`ListAgentsQueryError` 等于 `ApiError`、MSW handler 工厂可导入；反例断言会报错，脚本已删除）、主入口 `src/generated/index.ts` 及非 `*.msw.ts` 文件不导入 msw/@faker-js、turbo run build --filter=web --force、git diff --check（项目尚无单元测试框架，任务 6 引入），通过（第 1 轮）
  - 对应验收标准：R02-AC2、R02-AC4、R02-AC5
- [ ] 4. 编写有状态 mock
  - [✅] 4.1 `mocks/auth.ts`（`MOCK_USER`、`createMockAccessToken`、`readMockTokenSubject`）与 `mocks/seed.ts`：≥3 分类、每类 ≥6 Tag、≥30 已上架 Agent（含免费/付费、部分属于 `MOCK_USER`）、≥3 任务（多种状态，其中一个有多条结果，含 text/link/image）
    - 测试：pnpm check（78 个文件 0 错误，仅 apps/fumadocs 既有 4 warning、2 info）、turbo run check-types --force（api-client、ui、web）、临时脚本（tsx 运行，已删除）468 项检查：mock token 往返、确定性、UTF-8 sub、header alg none、13 种非法输入返回 null 不抛错；种子确定性与每次返回新对象、ID 唯一且为 v4 格式 UUID、4 分类各 8 Tag、34 个 Agent 中 32 个上架（免费/付费都有）、MOCK_USER 拥有 5 个（4 上架 1 下架）、Agent/任务字段满足 AgentInput/TaskInput 长度、数量、https endpoint、EVM 地址、预算格式与 Tag 属于所选分类、5 个任务覆盖 5 种状态且状态与结果/最终结果一致、各任务 matchedAgentIds 与需求 4.1 匹配集合完全一致、in_progress 任务含 text/link/image 三条结果且匹配中含 MOCK_USER 已下架 Agent、pending_match 任务没有上架 Agent 覆盖全部 Tag、时间先后（上架 < 任务创建 < 提交结果，在用列表晚于上架）、在用 Agent 均为免费上架；auth.ts/seed.ts 不导入 msw/@faker-js；git diff --check（项目尚无单元测试框架，任务 6 引入），通过（第 2 轮）
  - [ ] 4.2 `mocks/store.ts`：内存 + `localStorage` 持久化、损坏时重置、测试用 `resetStore()`
  - [ ] 4.3 `mocks/matching.ts`：需求 4.1 匹配与排序
  - [ ] 4.4 `mocks/handlers.ts`、`browser.ts`、`node.ts`：把生成的 handler 接到 store；鉴权（401/403/404/409）与筛选、分页逻辑。orval 生成的 handler 固定返回成功状态（JSON 接口 200/201，`PUT`/`DELETE /me/used-agents/{agentId}` 为 204），resolver 的返回值只作为成功响应体，所以错误状态由 resolver `throw HttpResponse.json(<Error>, { status })` 返回（msw 2.x 把抛出的 Response 直接作为响应，W5 CR 时已用 msw 2.15 验证）；`tagIds` 用 `URL.searchParams.get` 取值（已解码）再按逗号拆分
  - 对应验收标准：R02-AC6、R02-AC7、R02-AC8、R02-AC9
- [ ] 5. apps/web 接入
  - 说明：依赖 `@market-agent-web/api-client`；`lib/api-client.ts`（`configureApiClient`，token 获取函数先返回 `null`，R03 接入 Privy）；`lib/msw.ts` 动态加载；`providers.tsx` 加 `MockGate`；`msw init apps/web/public`；`lib/query-client.ts` 完善 `QueryCache.onError`（toast + Retry，跳过 401/403/404 和 `meta.skipGlobalErrorToast` 的查询；Retry 用 `queryClient.refetchQueries({ queryKey, exact: true })`）
  - 对应验收标准：R02-AC4、R02-AC6、R02-AC10
- [ ] 6. 搭建测试基础设施（Vitest + Testing Library + jsdom + Playwright，已确认）
  - 说明：Vitest 配置（`apps/web` 用 jsdom 并在 setup 中启动 `msw/node` server、`packages/api-client` 用 node）；Playwright 配置（mock 模式生产构建）；根脚本 `test`、`test:e2e`，turbo 加 `test` 任务
  - 对应验收标准：R02-AC11
- [ ] 7. 编写测试
  - 说明：`matching.ts` 单元测试（需求 4.1 示例：任务 `[文案, 英文]` 匹配 A `[文案, 英文, 翻译]`、不匹配 B `[文案]`；不同分类不匹配；下架的 Agent 不产生新匹配、不计入匹配数量，但已建立的匹配在 matched-agents 中仍返回；排序按多余 Tag 数、再按上架时间）；`custom-fetch` 测试（拼接 base URL；有/无 token 时的请求头；只传 `getAccessToken` 时保留已配置的 `baseUrl`；非 2xx 抛 `ApiError` 且解析 `fieldErrors`；非 JSON 错误体；网络错误；2xx 响应体读取中断为 `network_error`；读取成功或错误响应体时被取消原样抛 `AbortError`）；`mocks/auth.ts` 测试（`createMockAccessToken` 生成的 token 能被 `readMockTokenSubject` 解析出同一 `sub`；非法 token 返回 `null`）；store 测试（写操作后读到变化、写入 localStorage 后重新加载仍在、损坏数据重置为种子）；handlers 测试（`/agents` 的 `tagIds` AND 语义、`freeOnly`、`keyword`、分页 total；需登录接口无 token 返回 401；非发布者取 results 返回 403；`PUT /me/used-agents/{agentId}` 在 HTTP 层断言状态码：无 token 401、不存在 404、付费或已下架 409、免费上架 204 且重复调用仍为 204；`tagIds` 以 `a%2Cb` 编码发出时按两个 Tag 筛选）；query-client 测试（查询失败弹 toast 且点击 Retry 触发 refetch，404 不弹）；手动核对 `NEXT_PUBLIC_API_MOCK=false` 时生产构建首屏 chunk 中不含 msw
  - 对应验收标准：R02-AC2 ~ R02-AC11
- [ ] 8. 自测并对照 requirements.md 逐条验收
- CR（2026-12-18）：Codex 提出 1 条，采纳 1 条（根 `api:generate` 与包内 `generate` 脚本在 `orval.config.ts` 出现前必然失败，已挪到任务 3.2）；不采纳：无
- CR（2026-12-18）：Codex 提出 4 条，采纳 3 条（截止日期「今天」的后端判断规则：openapi.yaml 写明后端只拒绝早于 UTC−12 当前日期的值；mock 错误状态：任务 4.4 写明 resolver 抛出 `HttpResponse.json` 返回 401/404/409，任务 7 补 HTTP 层状态码测试；`tagIds` 实际被编码为 `a%2Cb`：openapi.yaml 写明先解码再拆分，更正 design.md 的说明，任务 7 补测试）；不采纳：`AgentDetail` 显式拒绝 `endpoint`（OpenAPI 3.0 在 allOf 组合下无法只对公开响应禁止该字段，`additionalProperties: false` 会连带拒绝 `OwnedAgent` 的字段，改结构与 design.md 数据模型冲突；项目没有响应契约校验，R05-AC2 由后端实现和 R05 的组件/mock 测试保证）
- CR（2026-12-18）：Codex 提出 3 条，采纳 3 条（`configureApiClient` 改为按字段增量更新，R03 只注入 `getAccessToken` 时不再把 `baseUrl` 重置为相对路径；2xx 响应体读取时连接中断包装为 `network_error`；读取错误响应体时被取消原样抛 `AbortError`，不再变成 `http_<status>`；design.md 补充对应细节，任务 7 补测试点）；不采纳：无
- CR（2026-12-18）：Codex 提出 2 条，采纳 0 条；不采纳：种子图片结果改为本地图片（design.md 任务 4.1 已明确选用 `picsum.photos` 外部 URL，离线时由 R08 的「Image failed to load」占位处理，R08 端到端测试需离线时拦截该域名或改本地图片，归 R08 任务 6 处理；改为本地图片要改 design.md，且 api-client 的种子数据依赖 apps/web 的静态资源不符合依赖方向）；种子链接结果改为本地示例文档（`example.com` 是 IANA 保留的示例域名，与种子 Agent 的 `agents.example.com` endpoint 一致，属于 R04 已确认的「自拟示例数据」；R08-AC5 要求的是链接可点击、新标签页打开并带 `rel="noopener noreferrer"`，不要求链接目标有真实内容；同样需要 api-client 依赖 apps/web 的静态资源）
