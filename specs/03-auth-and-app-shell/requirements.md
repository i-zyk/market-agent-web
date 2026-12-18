# R03 登录与全局框架

> 来源：需求.md 第 3.1 节「登录与全局框架」，第 5 节「非功能需求」（响应式、无障碍、安全），第 7 节「待确认问题」1、4、5

## 背景与目标

平台的上传 Agent、发布任务、个人中心等操作都需要登录。真实模式用 Privy 提供钱包和邮箱登录，mock 模式提供不依赖 Privy 和网络的「模拟登录」，并搭好所有页面共用的顶部导航、主题和「先登录再回到原操作」的机制，后续页面直接复用。

## 用户故事

- 作为访客，我希望不登录也能浏览 Agent 市场和 Agent 详情，以便先了解平台。
- 作为用户，我希望用钱包或邮箱登录，并在顶部菜单看到自己的地址、能复制和退出。
- 作为用户，我希望点了需要登录的按钮后，登录完成能自动继续刚才的操作，而不是重新找入口。
- 作为用户，我希望界面跟随系统的深浅色设置，也能手动切换。
- 作为演示者或测试者，我希望在 mock 模式下不联网、不配置 Privy 也能登录，以便离线演示和跑端到端测试。

## 验收标准

- [ ] R03-AC1：当在任意页面时，顶部导航应当包含 Logo（链接到 Agent 市场）、「Agent Market」、「Post a Task」、「My Account」链接，以及未登录时的「Log in」按钮或已登录时的用户菜单；当前所在页面的链接带 `aria-current="page"` 并有视觉高亮。
- [ ] R03-AC2：当宽度小于 768px 时，导航链接收进一个可用键盘打开/关闭的菜单按钮；宽度 375px～1440px 之间页面不出现横向滚动条。
- [ ] R03-AC3：当真实模式（`NEXT_PUBLIC_API_MOCK=false`）下未登录用户点击「Log in」时，应当弹出 Privy 登录窗口，可选择钱包登录或邮箱登录；真实模式下 `NEXT_PUBLIC_PRIVY_APP_ID` 为空时，页面正常渲染，点击「Log in」提示「Login is not configured」，不报错崩溃。
- [ ] R03-AC4：当用户已登录时，用户菜单触发按钮显示头像和缩短的钱包地址（格式 `0x12ab…89cd`，前 6 位 + `…` + 后 4 位）；菜单中有「Copy address」（复制完整地址并 toast 提示）和「Log out」（退出后回到未登录状态）。
- [ ] R03-AC5：当未登录用户点击受保护的入口（「Post a Task」「My Account」、上传 Agent、USE FREE、Select as Final）时，应当先弹出登录；登录成功后自动继续原操作（导航到目标页或执行原动作）；用户关闭登录窗口时停留在原处、不执行原操作。
- [ ] R03-AC6：当未登录用户直接访问受保护路由（`/agents/new`、`/agents/[agentId]/edit`、`/tasks/new`、`/me`）时，页面显示「请先登录」说明和登录按钮，登录成功后在原页面显示内容，不跳走。
- [ ] R03-AC7：当用户已登录时，通过 `packages/api-client` 发出的请求带 `Authorization: Bearer <Privy access token>`；退出登录后不再携带。
- [ ] R03-AC8：当首次访问时，主题跟随系统设置；用户可以通过主题切换按钮在浅色、深色、跟随系统之间切换；Privy 登录窗口的主题与当前主题一致。
- [ ] R03-AC9：当用键盘 Tab 遍历顶部导航时，所有链接、按钮、菜单项都能聚焦和操作，焦点样式可见；页面提供「Skip to content」跳转链接。
- [ ] R03-AC10：当查看界面文案时，全部为英文，并集中定义在文案文件中（不散落在组件里）；`<html lang="en">`。
- [ ] R03-AC11：当访问 `/agents`、`/agents/new`、`/agents/[agentId]`、`/agents/[agentId]/edit`、`/tasks/new`、`/tasks/[taskId]`、`/me` 时，路由都存在（尚未实现的先显示占位内容），`/` 重定向到 `/agents`。
- [ ] R03-AC12：当 mock 模式（`NEXT_PUBLIC_API_MOCK=true`）下未登录用户点击「Log in」或受保护入口时，应当弹出「模拟登录」对话框（明确标注仅用于演示/测试），不加载 Privy、不发起任何对外网络请求；点击「Continue as test user」后以固定测试用户（R02 `MOCK_USER`，带钱包地址）登录，R03-AC4～AC7 的行为与真实模式一致（请求带 mock token，mock handler 识别为该用户）；关闭对话框视为取消登录；刷新页面后保持登录，「Log out」后退出。
- [ ] R03-AC13：当真实模式下运行时，界面上不出现「模拟登录」入口。

## 不在范围内

- 各业务页面的具体内容（R04～R09）。
- 后端对 Privy token 的校验（`market-server` 负责）。
- 提供或编造 `NEXT_PUBLIC_PRIVY_APP_ID` 的值（由用户之后提供）；Privy 控制台配置。
- 多语言切换功能本身（只预留结构）。

## 依赖

- 依赖 R01 移除旧后端
- 依赖 R02 接口客户端与 Mock

## 已确认问题

> 以下问题已于 2026-12-18 由用户确认：全部按原暂定方案执行（「mock 模式下的登录」除外，按用户答复执行）。

- **登录方案**（需求文档待确认问题 1，已确认）：真实模式全部使用 Privy。
- **「暂不做鉴权」的含义**（需求文档待确认问题 5，已确认）：「需要登录，但不审核 Agent 的能力」。
- **邮箱登录用户的钱包地址**（已确认）：在 Privy 配置 `embeddedWallets.ethereum.createOnLogin: 'users-without-wallets'`，为没有钱包的用户自动创建嵌入式钱包（Privy 控制台需同时开启嵌入式钱包，由用户配置）。
- **mock 模式下的登录**（已确认，按用户答复）：mock 模式（`NEXT_PUBLIC_API_MOCK=true`）提供「模拟登录」：不经过 Privy，用固定测试用户（R02 的 `MOCK_USER`），用于离线演示和端到端测试。真实模式（`NEXT_PUBLIC_API_MOCK=false`）走 Privy。`NEXT_PUBLIC_PRIVY_APP_ID` 先在 `.env.schema` 里声明（R01），值由用户之后提供，不得编造；真实模式下缺少该值时，界面提示登录未配置。
- **界面语言**（需求文档待确认问题 4，已确认）：英文界面；不引入 i18n 库，文案集中放在 `apps/web/src/messages/en.ts`，以后接入 i18n 库时替换。
