/**
 * 当前登录账号（未登录为 `null`），由应用根部一直挂载的 `ApiAuthBridge` 在账号变化时写入。
 *
 * 放在组件之外：发起请求的组件可能在请求返回前就被卸载（例如登出后 `AuthGuard` 换掉页面内容），
 * 卸载的组件不会再收到账号变化；请求返回时从这里读，才能知道结果是否还属于当前会话。
 */
let currentAccount: string | null = null;

export const setSessionAccount = (account: string | null): void => {
	currentAccount = account;
};

export const getSessionAccount = (): string | null => currentAccount;
