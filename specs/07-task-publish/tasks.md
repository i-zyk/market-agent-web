# R07 发布任务 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [ ] 1. 校验规则
  - 说明：`lib/date.ts`（`getLocalToday`）、`lib/validation/task-schema.ts`（`createTaskFormSchema(categories, today)`，预算正则、截止日期比较、命名常量）
  - 对应验收标准：R07-AC2、R07-AC3
- [ ] 2. 匹配数量组件
  - 说明：`components/task/matching-count.tsx`（防抖、enabled 条件、role=status、0 时提示、加载与失败状态、跳过全局 toast）
  - 对应验收标准：R07-AC4
- [ ] 3. 任务表单与页面
  - 说明：`task-form.tsx`（复用 form-field、category-tag-field maxTags=5、预算 USDC 与说明、原生日期 min=今天、聚焦首个错误）；`app/tasks/new/page.tsx` + `create-task-page.tsx`（AuthGuard、`POST /tasks`、错误映射、跳转详情、刷新「我的任务」缓存）
  - 对应验收标准：R07-AC1、R07-AC2、R07-AC3、R07-AC5、R07-AC6、R07-AC7、R07-AC8
- [ ] 4. 编写测试
  - 说明：`getLocalToday` 测试（固定系统时间与时区下的输出）；`createTaskFormSchema` 单元测试（标题 4/5/100/101 字；Tag 0/1/5/6 个与跨分类；描述 19/20/5000/5001；预算 `0`、`0.00`、`.5`、`1.234`、`-1`、`1e3` 非法，`0.5`、`10`、`10.25` 合法；截止日期昨天非法、今天与明天合法、空值合法）；`MatchingCount` 组件测试（未选 Tag 不请求；选择停止变化 300ms 后才请求，防抖和请求期间显示「Checking…」；请求失败只在组件内显示错误、不弹全局 toast；快速切换只以最后一次为准；N=0 显示提示；有 `role="status"`）；页面组件测试（提交成功调用 POST 且 deadline 为空时不传、跳转 `/tasks/[id]`；字段错误映射；500 toast 且内容保留；提交中按钮禁用）；mock 一致性测试（任务 Tag `[文案, 英文]` 时数量与需求 4.1 规则一致）；端到端：发布任务 → 跳转到新任务的 `/tasks/[id]`（只断言创建成功和导航到的 URL；详情页此时仍是 R03 占位，「详情页显示刚填写的信息」的断言在 R08 补上）；375px 宽度下键盘完成表单
  - 对应验收标准：R07-AC1 ~ R07-AC8
- [ ] 5. 自测并对照 requirements.md 逐条验收
