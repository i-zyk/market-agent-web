# R02 接口客户端与 Mock - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 建立 packages/api-client 包骨架
  - 说明：`package.json`（名称、`exports`）、`tsconfig.json`（继承 `@market-agent-web/config`）；catalog 中加入 `orval`、`msw`、`@faker-js/faker`（已确认）；`biome.json` 排除 `packages/api-client/src/generated`（`generate` 与根 `api:generate` 脚本挪到任务 3.2，与 `orval.config.ts` 一起加，避免出现必然失败的命令）
  - 对应验收标准：R02-AC1
  - 测试：pnpm install --frozen-lockfile、pnpm check、turbo run check-types --force、pnpm --filter @market-agent-web/api-client exec orval --version（8.54.0）及 msw 2.15.0 / @faker-js/faker 10.6.0 包根导入检查（项目尚无单元测试框架，任务 6 引入），通过（第 1 轮）
- [ ] 2. 起草 openapi.yaml
  - 说明：按 design.md「数据模型」「接口设计」写全部 schemas 与 paths，含错误响应、分页参数与分页响应
  - 对应验收标准：R02-AC1、R02-AC3
- [ ] 3. 编写 custom-fetch 与 ApiError，配置 orval 并生成代码
  - [ ] 3.1 `src/api-error.ts`、`src/custom-fetch.ts`（`configureApiClient`、base URL、Bearer token、错误解析）；`package.json` 加 `check-types` 脚本（`tsc --noEmit`，任务 1 时包内无源文件，见 design.md「风险与取舍」）
  - [ ] 3.2 `orval.config.ts`（react-query + fetch + mutator + msw 生成器）；`package.json` 加 `generate` 脚本（`orval --config ./orval.config.ts`），根 `package.json` 加 `api:generate`（`pnpm --filter @market-agent-web/api-client generate`）；运行 `pnpm api:generate`，提交生成代码
  - 对应验收标准：R02-AC2、R02-AC4、R02-AC5
- [ ] 4. 编写有状态 mock
  - [ ] 4.1 `mocks/auth.ts`（`MOCK_USER`、`createMockAccessToken`、`readMockTokenSubject`）与 `mocks/seed.ts`：≥3 分类、每类 ≥6 Tag、≥30 已上架 Agent（含免费/付费、部分属于 `MOCK_USER`）、≥3 任务（多种状态，其中一个有多条结果，含 text/link/image）
  - [ ] 4.2 `mocks/store.ts`：内存 + `localStorage` 持久化、损坏时重置、测试用 `resetStore()`
  - [ ] 4.3 `mocks/matching.ts`：需求 4.1 匹配与排序
  - [ ] 4.4 `mocks/handlers.ts`、`browser.ts`、`node.ts`：把生成的 handler 接到 store；鉴权（401/403/404/409）与筛选、分页逻辑
  - 对应验收标准：R02-AC6、R02-AC7、R02-AC8、R02-AC9
- [ ] 5. apps/web 接入
  - 说明：依赖 `@market-agent-web/api-client`；`lib/api-client.ts`（`configureApiClient`，token 获取函数先返回 `null`，R03 接入 Privy）；`lib/msw.ts` 动态加载；`providers.tsx` 加 `MockGate`；`msw init apps/web/public`；`lib/query-client.ts` 完善 `QueryCache.onError`（toast + Retry，跳过 401/403/404 和 `meta.skipGlobalErrorToast` 的查询；Retry 用 `queryClient.refetchQueries({ queryKey, exact: true })`）
  - 对应验收标准：R02-AC4、R02-AC6、R02-AC10
- [ ] 6. 搭建测试基础设施（Vitest + Testing Library + jsdom + Playwright，已确认）
  - 说明：Vitest 配置（`apps/web` 用 jsdom 并在 setup 中启动 `msw/node` server、`packages/api-client` 用 node）；Playwright 配置（mock 模式生产构建）；根脚本 `test`、`test:e2e`，turbo 加 `test` 任务
  - 对应验收标准：R02-AC11
- [ ] 7. 编写测试
  - 说明：`matching.ts` 单元测试（需求 4.1 示例：任务 `[文案, 英文]` 匹配 A `[文案, 英文, 翻译]`、不匹配 B `[文案]`；不同分类不匹配；下架的 Agent 不产生新匹配、不计入匹配数量，但已建立的匹配在 matched-agents 中仍返回；排序按多余 Tag 数、再按上架时间）；`custom-fetch` 测试（拼接 base URL；有/无 token 时的请求头；非 2xx 抛 `ApiError` 且解析 `fieldErrors`；非 JSON 错误体；网络错误）；`mocks/auth.ts` 测试（`createMockAccessToken` 生成的 token 能被 `readMockTokenSubject` 解析出同一 `sub`；非法 token 返回 `null`）；store 测试（写操作后读到变化、写入 localStorage 后重新加载仍在、损坏数据重置为种子）；handlers 测试（`/agents` 的 `tagIds` AND 语义、`freeOnly`、`keyword`、分页 total；需登录接口无 token 返回 401；非发布者取 results 返回 403）；query-client 测试（查询失败弹 toast 且点击 Retry 触发 refetch，404 不弹）；手动核对 `NEXT_PUBLIC_API_MOCK=false` 时生产构建首屏 chunk 中不含 msw
  - 对应验收标准：R02-AC2 ~ R02-AC11
- [ ] 8. 自测并对照 requirements.md 逐条验收
- CR（2026-12-18）：Codex 提出 1 条，采纳 1 条（根 `api:generate` 与包内 `generate` 脚本在 `orval.config.ts` 出现前必然失败，已挪到任务 3.2）；不采纳：无
