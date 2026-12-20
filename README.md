# market-agent-web

Web3 Agent 任务派发平台的**前端仓库**：用户发布任务，平台按行业分类和 Tag 把任务派给 Agent，用户选定最终结果后把报酬付给 Agent 作者。需求见 [docs/需求.md](docs/需求.md)，开发约定见 [AGENTS.md](AGENTS.md)。

## 架构

| 仓库 | 内容 |
|---|---|
| `market-agent-web`（本仓库） | TypeScript monorepo：Next.js 前端、共享 UI 组件、由 OpenAPI 生成的接口客户端、文档站 |
| `market-server` | Go 后端（另一个仓库）：HTTP 接口、Privy 鉴权、派单匹配、链上事件同步，数据库为 PostgreSQL |

两个仓库之间只通过 OpenAPI 接口约定连接，本仓库不包含任何后端代码，也不需要数据库。

前端已交付 Agent 市场、详情与上传编辑、任务发布与详情、个人中心。使用 Mock 模式可以在本地走通这些页面。真实模式已验证 Privy 邮箱和钱包登录，真实业务接口及派单匹配依赖 `market-server`。 [需求和验收进度](specs/README.md)

```text
浏览器 ──► apps/web (Next.js :3001)
              │  Privy 登录 → access token
              │  packages/api-client（由 openapi.yaml 用 orval 生成）
              ▼
          market-server（Go :8080）

mock 模式：NEXT_PUBLIC_API_MOCK=true 时，MSW 在浏览器里拦截请求，不需要启动后端
```

## 技术栈

- **pnpm workspace + Turborepo**：monorepo 与任务编排，依赖版本由 `pnpm-workspace.yaml` 的 catalog 统一管理
- **Next.js 16 + React 19**：前端（App Router、Turbopack、React Compiler）
- **TanStack Query / TanStack Form + Zod**：数据请求与表单
- **Tailwind CSS 4 + shadcn/ui**：共享组件放在 `packages/ui`
- **Privy**：钱包和邮箱登录
- **OpenAPI + orval + MSW**：生成接口客户端并在本地模拟业务接口
- **varlock**：环境变量校验，生成类型化的 `env.ts`
- **Fumadocs**：文档站
- **Biome + Ultracite**：代码检查与格式化

## 开始开发

安装依赖（`postinstall` 会自动为 `apps/web` 生成 `src/env.ts`）：

```bash
pnpm install
```

只启动前端并使用 Mock 数据（日常开发用这个）：

```bash
NEXT_PUBLIC_API_MOCK=true pnpm dev:web
```

打开 Agent 市场后，从 **Log in** 进入登录弹窗，选择 **Continue as test user**。Mock 数据保存在当前浏览器，建议用同一个标签页进行写操作，以免多个标签页的写入相互覆盖。 [打开本地 Agent 市场](http://localhost:3001/agents)

启动全部应用（web 在 3001，文档站 fumadocs 在 4000）：

```bash
NEXT_PUBLIC_API_MOCK=true pnpm dev
```

## 环境变量

`apps/web/.env.schema` 声明并校验前端用到的变量，varlock 据此生成 `apps/web/src/env.ts`（生成文件，不要手改）。本地值写在 `apps/web/.env`（已被 git 忽略，不要提交）。

| 变量 | 作用 |
|---|---|
| `NEXT_PUBLIC_API_URL` | Go 后端地址，本地为 `http://localhost:8080` |
| `NEXT_PUBLIC_API_MOCK` | `true` 时用 MSW mock，不请求后端，默认 `false` |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Privy 应用 ID（公开值，不是密钥），mock 模式下可以不填 |

联调真实服务时，将 `NEXT_PUBLIC_API_MOCK` 设为 `false`，填写 `NEXT_PUBLIC_PRIVY_APP_ID`，将 `NEXT_PUBLIC_API_URL` 指向正在运行的 Go 服务，然后运行 `pnpm dev:web`。业务 API 的 Privy 令牌校验由 Go 服务负责。

修改 `.env.schema` 后运行 `pnpm env:generate` 重新生成 `env.ts`。代码里使用生成的 `ENV`，不要直接读 `process.env`（`NEXT_PUBLIC_*` 除外）。详见 [Varlock 的 monorepo 指南](https://varlock.dev/guides/monorepos/)。

## 项目结构

```text
market-agent-web/
├── apps/
│   ├── web/          # 前端：Next.js，端口 3001
│   └── fumadocs/     # 文档站：Fumadocs + Next.js，端口 4000
├── packages/
│   ├── api-client/   # OpenAPI 契约、生成客户端和 Mock 数据
│   ├── ui/           # 共享 shadcn/ui 组件与全局样式
│   └── config/       # 共享 tsconfig
├── docs/             # 需求文档
└── specs/            # 按需求拆分的规格（requirements / design / tasks）
```

## 共享 UI 组件

`packages/ui` 存放 shadcn/ui 组件，供各应用共用。

- 设计 token 和全局样式：`packages/ui/src/styles/globals.css`
- 共享组件：`packages/ui/src/components/*`
- shadcn 别名和样式配置：`packages/ui/components.json`、`apps/web/components.json`

在项目根目录运行下面的命令，把组件加到共享包：

```bash
npx shadcn@latest add accordion dialog popover sheet table -c packages/ui
```

引用方式：

```tsx
import { Button } from "@market-agent-web/ui/components/button";
```

只在 web 里用的组件放在 `apps/web/src/components/`。

## 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm install` | 安装依赖，并为 `apps/web` 生成 `env.ts` |
| `pnpm dev:web` | 只启动前端（3001） |
| `pnpm dev` | 启动全部应用：web（3001）和 fumadocs（4000） |
| `pnpm build` | 构建全部应用 |
| `pnpm check-types` | 类型检查 |
| `pnpm check` / `pnpm fix` | Ultracite（Biome）检查 / 自动修复 |
| `pnpm test` | 运行单元和组件测试 |
| `pnpm test:e2e` | 使用 Mock 生产构建运行 Chromium 端到端测试 |
| `pnpm env:generate` | 修改 `.env.schema` 后重新生成 `apps/web/src/env.ts` |
| `pnpm api:generate` | 根据 `packages/api-client/openapi.yaml` 重新生成接口客户端 |
