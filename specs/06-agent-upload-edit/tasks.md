# R06 上传与编辑 Agent - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [ ] 1. 校验规则
  - 说明：`lib/text.ts`（`countChars`）、`lib/validation/agent-schema.ts`（`createAgentFormSchema(categories)`，命名常量、顶层正则）
  - 对应验收标准：R06-AC2、R06-AC3
- [ ] 2. 通用表单组件
  - 说明：`components/form/form-field.tsx`（label、必填标识、字数、错误、aria 关联）；`components/form/category-tag-field.tsx`（分类单选、Tag 多选、上限禁用、切换清空、未选分类禁用）；shadcn 添加 `alert`；`lib/apply-field-errors.ts`
  - 对应验收标准：R06-AC1、R06-AC2、R06-AC3、R06-AC4、R06-AC7
- [ ] 3. Agent 表单
  - 说明：`agent-form.tsx`（TanStack Form、失焦校验、Tag 说明、免费开关默认关闭、提交中状态、聚焦首个错误）
  - 对应验收标准：R06-AC1 ~ R06-AC4、R06-AC10
- [ ] 4. 上传页
  - 说明：`app/agents/new/page.tsx` + `create-agent-page.tsx`（AuthGuard、默认收款地址、`POST /agents`、错误映射、成功 toast 并跳转详情、刷新相关缓存）
  - 对应验收标准：R06-AC5、R06-AC6、R06-AC7
- [ ] 5. 编辑页
  - 说明：`app/agents/[agentId]/edit/page.tsx` + `edit-agent-page.tsx`（`GET /me/agents/{id}` 预填、403 无权限、404、`PATCH` 保存并跳转）；`components/forbidden-state.tsx`
  - 对应验收标准：R06-AC8、R06-AC9
- [ ] 6. 编写测试
  - 说明：`countChars` 单元测试（首尾空白、中文、emoji）；`createAgentFormSchema` 单元测试（每个字段的边界：名称 1/2/50/51 字；Tag 0/1/10/11 个、跨分类 Tag；描述 19/20/2000/2001；作者描述 9/10/500/501；endpoint `http://`、`https://` 合法与非法；地址 39/40 位、非十六进制）；`CategoryTagField` 测试（切换分类清空 Tag；满 10 个后其他选项禁用；未选分类时禁用）；上传页组件测试（用 `MockAuthProvider` 登录：默认收款地址为 `MOCK_USER` 的钱包地址；失焦后显示错误且 `aria-invalid`；提交成功调用 POST 并跳转详情；后端返回 `fieldErrors` 时显示在对应字段；500 时 toast 且内容保留；提交中按钮禁用）；编辑页组件测试（预填含 endpoint；保存调用 PATCH；403 显示无权限且无 endpoint；404）；端到端：上传一个 Agent 后在市场中能搜到它；375px 宽度下可用键盘完成整个表单
  - 对应验收标准：R06-AC1 ~ R06-AC10
- [ ] 7. 自测并对照 requirements.md 逐条验收
