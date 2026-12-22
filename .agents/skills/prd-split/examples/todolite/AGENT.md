# AGENT.md

TodoLite 项目的技术约定。所有开发（包括 AI 生成的设计和代码）都要遵循本文件。

## 技术栈

- 前端：React 18 + TypeScript + Vite，UI 组件库 Ant Design 5，状态管理 Zustand，请求库 axios
- 后端：Node.js 20 + Express 4 + TypeScript
- 数据库：PostgreSQL 15，ORM 使用 Prisma，迁移用 `prisma migrate`
- 缓存 / 队列：Redis 7 + BullMQ
- 测试：Vitest；后端接口测试用 Supertest，前端组件测试用 Testing Library
- 包管理：pnpm workspace

## 目录结构

```
apps/
├── web/src/
│   ├── pages/          # 页面
│   ├── components/     # 通用组件
│   ├── api/            # 接口请求，按模块分文件
│   └── stores/         # Zustand store
└── server/
    ├── prisma/schema.prisma
    └── src/
        ├── routes/       # 路由：只做参数校验和调用 service
        ├── services/     # 业务逻辑
        ├── middlewares/
        ├── jobs/         # BullMQ 任务处理器
        ├── lib/          # 通用工具（prisma 客户端、redis、logger）
        ├── app.ts        # Express 应用
        └── worker.ts     # 独立的 worker 进程入口
packages/
└── shared/src/         # 前后端共享的类型和 zod schema
```

## 接口规范

- REST 风格，统一前缀 `/api/v1`
- 参数校验用 zod，schema 放在 `packages/shared`，前后端共用
- 成功：直接返回数据对象；列表返回 `{ items, total }`
- 失败：`{ "error": { "code": "UPPER_SNAKE_CASE", "message": "中文提示" } }`，用 HTTP 状态码区分错误类型
- 时间字段统一为 ISO 8601 UTC 字符串

## 鉴权

- 会话用 JWT，放在 httpOnly Cookie `tl_token` 中
- 中间件 `requireAuth` 校验 JWT，并在 `req.user` 上挂 `{ id }`
- 密码用 argon2 哈希

## 数据库

- 表名用复数 snake_case，Prisma model 用单数 PascalCase，通过 `@@map` 映射
- 主键 `id` 用 uuid
- 所有表都有 `created_at`、`updated_at`
- 业务数据一律软删除：使用 `deleted_at` 字段，查询默认过滤已删除数据

## 后台任务

- API 进程内不跑定时任务和耗时任务
- 定时任务、异步任务一律用 BullMQ，处理器放在 `apps/server/src/jobs/`，由 `worker.ts` 启动

## 测试要求

- 每个 service 都要有单元测试
- 每个接口至少有一条 Supertest 集成测试，覆盖成功和主要失败场景
- 测试数据库用独立的 PostgreSQL schema，每个测试文件运行前清空数据
