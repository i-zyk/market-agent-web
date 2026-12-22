# R03 登录与全局框架 - 技术设计

> 技术参考：[AGENTS.md](../../AGENTS.md)

## 技术约定

- 登录用 Privy（`@privy-io/react-auth`），支持钱包和邮箱登录（AGENTS.md「技术栈」）
- 前端拿到 Privy access token 后，请求头 `Authorization: Bearer <token>`；后端校验 token（AGENTS.md「架构与数据流」）
- `NEXT_PUBLIC_PRIVY_APP_ID` 是公开值（AGENTS.md「环境变量（apps/web）」）；在 `.env.schema` 中为 `@optional`、值由用户之后提供（R01，已确认）
- mock 模式 `NEXT_PUBLIC_API_MOCK=true` 用「模拟登录」，不经过 Privy（已确认，见 requirements.md）
- Privy、接口客户端的初始化放在 `apps/web/src/lib/`；只在 web 用的组件放 `apps/web/src/components/`（AGENTS.md「目录结构（目标）」「常见改动」）
- 路由放在 `apps/web/src/app/`（AGENTS.md「常见改动」）；Next.js 16 开启 `typedRoutes`、React Compiler（AGENTS.md「技术栈」）
- UI：Tailwind CSS 4、shadcn/ui（`@base-ui/react`）、lucide-react、next-themes、sonner；共享组件用 `npx shadcn@latest add <组件> -c packages/ui` 添加，引用 `@market-agent-web/ui/components/<name>`（AGENTS.md「技术栈」「常见改动」）
- 前端只做展示和交互，权限判断以后端为准（AGENTS.md「架构与数据流」）
- 不存放任何密钥（AGENTS.md「注意事项」）
- 写 Next.js 代码前先看 `apps/web/AGENTS.md` 指向的 `node_modules/next/dist/docs/`（AGENTS.md「注意事项」）
- 无障碍：语义化 HTML、可点击元素用 `<button>`/链接、禁止 div 加键盘事件（AGENTS.md「Ultracite 代码规范 › 无障碍」）
- React：函数组件、Hook 只在顶层调用、React 19 直接传 `ref`、多分支在 return 前算好（AGENTS.md「Ultracite 代码规范 › React 与 JSX」）
- Next.js：用 Metadata API 管理 head、用 `<Image>`（AGENTS.md「Ultracite 代码规范 › 框架专用规范」）

## 方案概述

- **登录抽象**（为同时支持 Privy 和模拟登录）：`apps/web/src/lib/auth/auth-context.ts` 定义 `AuthContext` 和 `useAuth()`，值为 `AuthState { ready: boolean; authenticated: boolean; user: AuthUser | null; login: (callbacks?: { onComplete?: () => void; onError?: () => void }) => void; logout: () => Promise<void>; getAccessToken: () => Promise<string | null> }`，`AuthUser { id: string; walletAddress: string | null; email: string | null }`。业务组件（header、user-menu、auth-guard、`useRequireAuth`、R06 的收款地址默认值等）只用 `useAuth()`，不直接 import `@privy-io/react-auth`。
- **AppAuthProvider**：`apps/web/src/lib/auth/app-auth-provider.tsx` 按 `NEXT_PUBLIC_API_MOCK` 选择实现：为真时渲染 `MockAuthProvider`；否则 `NEXT_PUBLIC_PRIVY_APP_ID` 非空时使用 `PrivyAuthProvider`：不用 `ssr: false` 包住整个子树，页面外壳和 children 始终服务端渲染；Privy SDK 只在客户端加载，加载完成前提供 `ready: false`、未登录的 `AuthState`，加载后再接管，为空时渲染 `UnconfiguredAuthProvider`（`ready: true`、未登录，`login()` 弹 `toast.error(messages.auth.loginNotConfigured)`）。mock 模式不加载 Privy SDK。放在 `providers.tsx` 中 `ThemeProvider` 之内、`QueryClientProvider` 之外。
- **PrivyAuthProvider**（真实模式）：`apps/web/src/lib/auth/privy-auth-provider.tsx` 渲染 `PrivyProvider`，`appId` 取 `NEXT_PUBLIC_PRIVY_APP_ID`，`loginMethods: ['wallet', 'email']`，`embeddedWallets.ethereum.createOnLogin: 'users-without-wallets'`（已确认），`appearance.theme` 由 `useTheme().resolvedTheme` 决定；内部组件用 `usePrivy()`、`useLogin({ onComplete, onError })` 适配成 `AuthState`（`login(callbacks)` 把回调存进 ref 后调用 Privy `login()`，Privy 的 `onComplete` 或登录终止时的 `onError` 转发给 ref 中的回调并清空，可重试的错误保留待执行操作；`user.walletAddress` 取 `user.wallet?.address`，`email` 取 `user.email?.address`）。
- **MockAuthProvider**（mock 模式，已确认）：`apps/web/src/lib/auth/mock-auth-provider.tsx`。登录状态存 `localStorage`（键 `market-agent-web:mock-auth:v1`，值为 `MOCK_USER.id`），挂载后读取再置 `ready: true`（避免水合不一致）；`login(callbacks)` 打开 `components/auth/mock-login-dialog.tsx`（`packages/ui` 的 `dialog`，标题「Mock login」，说明「Demo / test only — signs you in as a fixed test user without Privy」，按钮「Continue as test user」和「Cancel」）：确认 → 写入 localStorage、`authenticated: true`、调用 `onComplete`；取消或关闭 → 调用 `onError`。`user` 取 R02 的 `MOCK_USER`；`getAccessToken()` 在已登录时返回 `createMockAccessToken(MOCK_USER.id)`，未登录或退出后返回 `null`；`logout()` 清除 localStorage。组件测试直接用它包裹被测组件，不需要 mock Privy 模块。
- **注入 token**：`apps/web/src/components/auth/api-auth-bridge.tsx`（客户端组件，无 UI）在 `ready` 后调用 `configureApiClient({ getAccessToken })`，`getAccessToken` 来自 `useAuth()`；账号状态变化时移除无观察者的旧缓存、清空 mutation 缓存并重置仍挂载的查询，让活跃查询以新会话重新请求。
- **登录后继续原操作**：`apps/web/src/hooks/use-require-auth.ts` 导出 `useRequireAuth()`，返回 `requireAuth(action: () => void)`。已登录直接执行；未登录时把 `action` 存进 ref，调用 `useAuth().login({ onComplete, onError })`；`onComplete` 执行并清空 ref，`onError`（含用户关闭）只清空 ref。导航类入口用 `requireAuth(() => router.push(href))`。
- **受保护页面**：`apps/web/src/components/auth/auth-guard.tsx`，`ready` 前显示 Skeleton，未登录显示说明 + 「Log in」按钮（调用 `useAuth().login()`，不跳转），登录后渲染 children。
- **顶部导航**：重写 `header.tsx` 为 `<header>` + `<nav aria-label="Main">`；桌面端横排，移动端用 `packages/ui` 的 `sheet`（shadcn 添加）做抽屉菜单；当前路由由 `usePathname()` 判断，设置 `aria-current`。「Post a Task」「My Account」用 `requireAuth` 包装。
- **用户菜单**：`apps/web/src/components/auth/user-menu.tsx`，基于现有 `dropdown-menu`；头像用 shadcn `avatar`，图片缺省时显示由地址派生的渐变色背景 + 地址前两位（技术参考未规定头像来源，暂按此）；地址来自 `useAuth().user.walletAddress`；复制用 `navigator.clipboard.writeText` + `toast.success`。
- **主题**：保留 `theme-provider.tsx`（`defaultTheme="system"`、`enableSystem`），`mode-toggle.tsx` 改为三项（Light / Dark / System），文案来自 messages。
- **文案**：`apps/web/src/messages/en.ts` 导出 `messages` 对象（`as const`），按页面分组；组件通过直接 import 使用。
- **工具函数**：`apps/web/src/lib/format.ts` 的 `shortenAddress(address)`（后续页面复用）。
- **路由占位**：建立 R03-AC11 中列出的路由，占位页只渲染标题和「Coming soon」；`/` 用 `redirect('/agents')`。受保护占位页套 `AuthGuard`。
- **布局**：`layout.tsx` 加 `metadata`（title 模板 `%s · Agent Market`）、「Skip to content」链接、`<main id="main-content">`，内容区 `container mx-auto max-w-7xl px-4`。

## 涉及模块 / 文件

```text
apps/web/src/
├── app/
│   ├── layout.tsx                       # 修改
│   ├── page.tsx                         # redirect('/agents')
│   ├── agents/page.tsx                  # 占位（R04 替换）
│   ├── agents/new/page.tsx              # 占位（R06 替换）
│   ├── agents/[agentId]/page.tsx        # 占位（R05 替换）
│   ├── agents/[agentId]/edit/page.tsx   # 占位（R06 替换）
│   ├── tasks/new/page.tsx               # 占位（R07 替换）
│   ├── tasks/[taskId]/page.tsx          # 占位（R08 替换）
│   └── me/page.tsx                      # 占位（R09 替换）
├── components/
│   ├── header.tsx                       # 重写
│   ├── mode-toggle.tsx                  # 修改
│   ├── providers.tsx                    # 加 AppAuthProvider、ApiAuthBridge
│   └── auth/{auth-guard,user-menu,api-auth-bridge,login-button,mock-login-dialog}.tsx
├── hooks/use-require-auth.ts
├── lib/auth/{auth-context.ts,app-auth-provider.tsx,privy-auth-provider.tsx,mock-auth-provider.tsx,unconfigured-auth-provider.tsx}
├── lib/format.ts
└── messages/en.ts
packages/ui/src/components/{sheet,avatar,dialog}.tsx   # shadcn CLI 添加（已有的跳过）
apps/web/package.json                           # 新增 @privy-io/react-auth
```

## 数据模型

无新增接口。用户信息在真实模式来自 Privy 的 `user` 对象，在 mock 模式来自 R02 的 `MOCK_USER`，统一适配为 `AuthUser { id, walletAddress, email }`。

## 接口设计

无新增接口；本需求只把 token 注入 R02 的 `configureApiClient`。

## 关键流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant B as 受保护按钮
  participant R as useRequireAuth
  participant P as useAuth().login（Privy 或模拟登录对话框）
  U->>B: 点击（未登录）
  B->>R: requireAuth(action)
  R->>R: pendingAction = action
  R->>P: login({ onComplete, onError })
  alt 登录成功
    P-->>R: onComplete
    R->>R: action(); pendingAction = null
  else 用户关闭或失败
    P-->>R: onError
    R->>R: pendingAction = null
  end
```

## 异常与边界情况

- Privy 未 `ready` 时：登录按钮和用户菜单显示 Skeleton，避免闪烁；`requireAuth` 在未 ready 时不执行任何动作。
- 用户没有钱包地址（嵌入式钱包尚未创建完成）：菜单显示邮箱或「Account」，复制按钮禁用。
- 剪贴板 API 不可用或被拒：toast 提示复制失败。
- 真实模式缺少 `NEXT_PUBLIC_PRIVY_APP_ID`：不渲染 `PrivyProvider`（空 appId 会抛错），用 `UnconfiguredAuthProvider`，点击登录 toast 提示未配置。
- mock 模式 `localStorage` 不可用：模拟登录只保存在内存，刷新后需重新登录。
- 已登录用户 token 过期：`getAccessToken()` 由 Privy 自动刷新；拿不到时返回 `null`，后端返回 401，由页面提示重新登录。
- 同一页面连续点击多个受保护按钮：只保留最后一次的 pending action。

## 风险与取舍

- 新增依赖 `@privy-io/react-auth`（AGENTS.md 已列出）；shadcn 组件 `sheet`、`avatar`、`dialog` 通过 CLI 添加到 `packages/ui`（已存在的跳过）。
- 不引入 i18n 库，文案集中在 `messages/en.ts`（已确认）。
- 自动化测试中无法操作真实 Privy 弹窗：组件测试用 `MockAuthProvider` 包裹；`PrivyAuthProvider` 的适配逻辑单独测试并 mock `@privy-io/react-auth` 模块；端到端测试在 mock 模式下用「模拟登录」（已确认）。真实 Privy 登录需用户提供 App ID 后手动验证。
- 多一层登录抽象增加少量代码，换来 mock 模式可离线、业务组件不依赖 Privy。
- 邮箱用户自动创建嵌入式钱包需要在 Privy 控制台同时开启（已确认，由用户在控制台配置）。
