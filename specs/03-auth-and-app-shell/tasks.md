# R03 登录与全局框架 - 任务清单

> 完成一项后把 `- [ ]` 改为 `- [✅]`

- [✅] 1. 文案与工具函数
  - 说明：新建 `apps/web/src/messages/en.ts`（导航、登录、主题、占位页文案）；`apps/web/src/lib/format.ts` 的 `shortenAddress`；`layout.tsx` 保持 `lang="en"`，加 Metadata 标题模板
  - 对应验收标准：R03-AC4、R03-AC10
  - 测试：原生 Node 断言地址缩写、短地址和空输入（3 项），pnpm check、pnpm --filter web check-types、pnpm --filter web test（7 项）、git diff --check，均通过（第 1 轮）。
- [✅] 2. 路由占位与首页重定向
  - 说明：按 design.md 建立 7 个路由占位页；`/` 重定向到 `/agents`
  - 对应验收标准：R03-AC11
  - 测试：生产构建路由清单包含 7 个指定路由，pnpm test:e2e 验证首页跳转到 /agents 且 Mock API 可访问（1 项），pnpm check、pnpm --filter web check-types、git diff --check，均通过（第 1 轮）。
- [✅] 3. 登录抽象、Privy 与模拟登录
  - [✅] 3.1 `lib/auth/auth-context.ts`：`AuthState`、`AuthUser`、`useAuth()`
  - [✅] 3.2 `apps/web` 新增 `@privy-io/react-auth`；`lib/auth/privy-auth-provider.tsx`（appId、loginMethods、embeddedWallets、主题跟随，适配为 `AuthState`）
  - [✅] 3.3 `lib/auth/mock-auth-provider.tsx` + `components/auth/mock-login-dialog.tsx`（shadcn 添加 `dialog` 到 `packages/ui`，已有则跳过）：固定测试用户 `MOCK_USER`、mock token、localStorage 持久化
  - [✅] 3.4 `lib/auth/unconfigured-auth-provider.tsx` 与 `lib/auth/app-auth-provider.tsx`（按 `NEXT_PUBLIC_API_MOCK` / `NEXT_PUBLIC_PRIVY_APP_ID` 选择实现，Privy 用 `next/dynamic` 加载）
  - [✅] 3.5 `components/auth/api-auth-bridge.tsx`：注入 `getAccessToken`，退出时清空 query 缓存
  - [✅] 3.6 `providers.tsx` 组装 Provider 顺序
  - 对应验收标准：R03-AC3、R03-AC7、R03-AC8、R03-AC12、R03-AC13
  - 测试：pnpm install --frozen-lockfile（Privy 3.53.1，保持发布年龄策略，明确拒绝 @reown/appkit 版本检查脚本）、pnpm --filter web test（13 项，含登录确认与取消、刷新和退出、Privy 适配、未配置提示、请求令牌与缓存清理）、pnpm --filter web check-types、pnpm test:e2e（1 项）和 git diff --check，均通过（第 1 轮）。真实 Privy 联调按用户要求留待后续。
- [✅] 4. 登录后继续原操作与受保护页面
  - 说明：`hooks/use-require-auth.ts`（基于 `useAuth().login`）；`components/auth/auth-guard.tsx`；受保护占位页套 `AuthGuard`
  - 对应验收标准：R03-AC5、R03-AC6
  - 测试：pnpm --filter web test（16 项，新增未就绪、登录后原地展示内容、取消与保留最近操作的断言）、pnpm --filter web check-types、git diff --check 均通过（第 1 轮）。
- [✅] 5. 顶部导航与用户菜单
  - [✅] 5.1 shadcn 添加 `sheet`、`avatar` 到 `packages/ui`
  - [✅] 5.2 重写 `header.tsx`（语义化 nav、aria-current、移动端抽屉、受保护链接用 requireAuth）
  - [✅] 5.3 `components/auth/user-menu.tsx`、`login-button.tsx`（基于 `useAuth()`；头像、缩短地址、复制、退出）
  - [✅] 5.4 `mode-toggle.tsx` 改为 Light / Dark / System
  - [✅] 5.5 `layout.tsx`：Skip to content、`<main id="main-content">`、响应式容器
  - 对应验收标准：R03-AC1、R03-AC2、R03-AC4、R03-AC8、R03-AC9
  - 测试：pnpm test:e2e（4 项，含 375px 和 1440px、键盘导航和返回焦点、登录后续接、取消不跳转、刷新保持登录及三种主题）、pnpm --filter web test（19 项，含复制地址和退出）、pnpm --filter web check-types、git diff --check 通过（第 2 轮）。第一轮修正了桌面锚点断言和选择主题后的菜单关闭行为。
- [ ] 6. 编写测试
  - 说明：`shortenAddress` 单元测试（标准地址、短于 10 位的输入）；`MockAuthProvider` 测试（初始未登录且 `getAccessToken()` 返回 `null`；login 打开对话框，确认后 `authenticated` 为 true、user 为 `MOCK_USER`、调用 onComplete；取消调用 onError；刷新（重新挂载）后保持登录；logout 后清除；`getAccessToken` 返回的 token 能被 `readMockTokenSubject` 解析为 `MOCK_USER.id`）；`PrivyAuthProvider` 适配测试（mock `@privy-io/react-auth`：user 映射为 `AuthUser`；Privy onComplete/onError 转发到 login 回调）；`AppAuthProvider` 测试（mock=true 用模拟登录；mock=false 且 App ID 为空时点击登录 toast「Login is not configured」且不抛错）；`useRequireAuth` 测试（用 `MockAuthProvider`：已登录直接执行；未登录调用 login，onComplete 后执行一次；onError 后不执行；连续两次只执行最后一次）；`AuthGuard` 测试（未 ready 显示骨架、未登录显示登录按钮、已登录渲染 children）；`UserMenu` 测试（显示缩短地址、点击复制调用 clipboard 并 toast、点击退出调用 logout）；`Header` 测试（当前路由 `aria-current="page"`、未登录点击 My Account 调用 login 而不导航）；`ApiAuthBridge` 测试（登录后请求带 Bearer 头，退出后不带）；端到端（Playwright，mock 模式，宽度 375 和 1440）：导航可见、未登录点击 My Account → 模拟登录对话框 → Continue as test user → 进入 `/me` 且用户菜单显示缩短地址、刷新后仍登录、Log out 后恢复 Log in、无横向滚动、移动端菜单可用键盘打开、Tab 能遍历导航、主题切换生效、`/` 重定向到 `/agents`
  - 对应验收标准：R03-AC1 ~ R03-AC13
- [ ] 7. 自测并对照 requirements.md 逐条验收
- CR（2026-12-19）：Codex 提出 3 条，采纳 3 条。为生成的 Dialog 补齐 Biome 覆盖，保留 Privy 可重试错误时的登录回调，并在会话变化时重置挂载查询。新增针对可重试错误和挂载查询的回归断言。
- CR（2026-12-19）：Codex 提出 3 条，采纳 3 条。退出后恢复登录按钮焦点，限制窄屏品牌文字宽度，并在进入桌面断点时关闭移动端导航。
