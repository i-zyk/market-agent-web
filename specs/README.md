# 需求总览

> 需求来源：[docs/需求.md](../docs/需求.md)　技术参考：[AGENTS.md](../AGENTS.md)　生成日期：2026-12-18
>
> 一个需求的 tasks.md 全部完成后，把下表中该需求的状态改为 `- [✅]`

| 序号 | 需求 | 依赖 | 状态 |
|------|------|------|------|
| R01 | [移除旧后端](01-legacy-backend-removal/requirements.md) | 无 | - [✅] |
| R02 | [接口客户端与 Mock](02-api-client-and-mock/requirements.md) | R01 | - [✅] |
| R03 | [登录与全局框架](03-auth-and-app-shell/requirements.md) | R01、R02 | - [✅] |
| R04 | [Agent 市场](04-agent-market/requirements.md) | R02、R03 | - [✅] |
| R05 | [Agent 详情](05-agent-detail/requirements.md) | R02、R03、R04 | - [✅] |
| R06 | [上传与编辑 Agent](06-agent-upload-edit/requirements.md) | R02、R03、R04、R05 | - [✅] |
| R07 | [发布任务](07-task-publish/requirements.md) | R02、R03、R06 | - [✅] |
| R08 | [任务详情](08-task-detail/requirements.md) | R02、R03、R04、R05 | - [✅] |
| R09 | [个人中心](09-user-center/requirements.md) | R02、R03、R04、R05、R08 | - [✅] |

## 建议开发顺序

1. R01 移除旧后端
2. R02 接口客户端与 Mock
3. R03 登录与全局框架
4. R04 Agent 市场
5. R05 Agent 详情
6. R06 上传与编辑 Agent
7. R07 发布任务
8. R08 任务详情
9. R09 个人中心

## 说明

- R03 会为所有业务路由先建占位页（开启了 `typedRoutes`，链接指向的路由必须存在），后续需求把对应占位页替换成真实页面，因此 R04～R09 之间只按功能依赖排序。
- R06～R09 依赖前序需求，主要是复用前序需求建立的共享组件（Agent 卡片、分页、`NotFoundState`、「分类 + Tag 选择」表单组件、任务状态徽标等）。
- 需求文档第 6 节的阶段 ②（切换真实接口）和阶段 ③（接入真实匹配）依赖 `market-server`，不在本批拆分范围内；本批交付的代码在 `NEXT_PUBLIC_API_MOCK=false` 时直接请求 `NEXT_PUBLIC_API_URL`，接口按 `packages/api-client/openapi.yaml` 实现即可接入。
