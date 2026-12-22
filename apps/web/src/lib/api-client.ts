import { configureApiClient } from "@market-agent-web/api-client/custom-fetch";

import { ENV } from "@/env";

/**
 * 初始化 `packages/api-client`：请求地址以 `NEXT_PUBLIC_API_URL` 为前缀。
 * mock 模式也使用同一个地址，MSW 的 handler 按 `*\/api/v1/...` 匹配任意域名。
 * token 获取函数暂时返回 `null`（未登录），R03 由 `api-auth-bridge` 注入 Privy 的 access token。
 */
export const setupApiClient = (): void => {
	configureApiClient({
		baseUrl: ENV.NEXT_PUBLIC_API_URL,
		getAccessToken: () => null,
	});
};
