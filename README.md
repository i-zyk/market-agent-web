# market-agent-web

Web3 Agent 任务派发平台的**前端仓库**：用户发布任务，平台按行业分类和 Tag 把任务派给 Agent，用户选定最终结果后把报酬付给 Agent 作者。需求见 [docs/需求.md](docs/需求.md)，开发约定见 [AGENTS.md](AGENTS.md)。

## 架构

| 仓库 | 内容 |
|---|---|
| `market-agent-web`（本仓库） | TypeScript monorepo：Next.js 前端、共享 UI 组件、由 OpenAPI 生成的接口客户端、文档站 |
| `market-server` | Go 后端（另一个仓库）：HTTP 接口、Privy 鉴权、派单匹配、链上事件同步，数据库为 PostgreSQL |

两个仓库之间只通过 OpenAPI 接口约定连接，本仓库不包含任何后端代码，也不需要数据库。

> **当前状态**：下图是目标架构。目前 `apps/web` 只有一个占位首页，还没有接入接口客户端、MSW 和 Privy，本地开发不需要启动后端。接口客户端与 MSW mock 计划在 R02（[specs/02-api-client-and-mock](specs/02-api-client-and-mock/requirements.md)）接入，Privy 登录计划在 R03（[specs/03-auth-and-app-shell](specs/03-auth-and-app-shell/requirements.md)）接入。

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
- **Privy**：钱包和邮箱登录（计划在 R03 接入）
- **OpenAPI + orval + MSW**：生成接口客户端与 mock（计划在 R02 接入）
- **varlock**：环境变量校验，生成类型化的 `env.ts`
- **Fumadocs**：文档站
- **Biome + Ultracite**：代码检查与格式化

## 开始开发

安装依赖（`postinstall` 会自动为 `apps/web` 生成 `src/env.ts`）：

```bash
pnpm install
```

只启动前端（日常开发用这个）：

```bash
pnpm dev:web
```

浏览器打开 [http://localhost:3001](http://localhost:3001)。目前前端只渲染占位首页，不请求任何接口，不需要启动后端。R02 接入接口客户端后，前端会请求 `NEXT_PUBLIC_API_URL` 指向的 Go 后端；没有后端时可以把 `NEXT_PUBLIC_API_MOCK` 设为 `true`，改用 MSW mock。

启动全部应用（web 在 3001，文档站 fumadocs 在 4000）：

```bash
pnpm dev
```

## 环境变量

`apps/web/.env.schema` 声明并校验前端用到的变量，varlock 据此生成 `apps/web/src/env.ts`（生成文件，不要手改）。本地值写在 `apps/web/.env`（已被 git 忽略，不要提交）。

下表三个变量目前只在 `.env.schema` 中声明，应用代码还没有使用，分别在 R02（接口地址、mock）和 R03（Privy）接入后生效。

| 变量 | 作用 |
|---|---|
| `NEXT_PUBLIC_API_URL` | Go 后端地址，本地为 `http://localhost:8080` |
| `NEXT_PUBLIC_API_MOCK` | `true` 时用 MSW mock，不请求后端，默认 `false` |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Privy 应用 ID（公开值，不是密钥），mock 模式下可以不填 |

修改 `.env.schema` 后运行 `pnpm env:generate` 重新生成 `env.ts`。代码里使用生成的 `ENV`，不要直接读 `process.env`（`NEXT_PUBLIC_*` 除外）。详见 [Varlock 的 monorepo 指南](https://varlock.dev/guides/monorepos/)。

## 项目结构

```text
market-agent-web/
├── apps/
│   ├── web/          # 前端：Next.js，端口 3001
│   └── fumadocs/     # 文档站：Fumadocs + Next.js，端口 4000
├── packages/
│   ├── ui/           # 共享 shadcn/ui 组件与全局样式
│   └── config/       # 共享 tsconfig
├── docs/             # 需求文档
└── specs/            # 按需求拆分的规格（requirements / design / tasks）
```

接口客户端 `packages/api-client`（含 `openapi.yaml` 副本和 orval 生成的代码）会在后续需求中加入，目标结构见 [AGENTS.md](AGENTS.md)「目录结构（目标）」。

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
| `pnpm env:generate` | 修改 `.env.schema` 后重新生成 `apps/web/src/env.ts` |
