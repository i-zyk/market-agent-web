import {
	configureApiClient,
	resetApiClientConfig,
} from "@market-agent-web/api-client/custom-fetch";
import { server } from "@market-agent-web/api-client/mocks/node";
import { resetStore } from "@market-agent-web/api-client/mocks/store";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";

/**
 * 测试里接口客户端的 base URL。jsdom 环境下请求走 Node 的 fetch，只接受绝对地址；
 * MSW handler 按 `*\/api/v1/...` 匹配任意域名，这里用本地后端的默认地址。
 */
const TEST_API_BASE_URL = "http://localhost:8080";

beforeAll(() => {
	// 复用 packages/api-client 的有状态 mock handler；漏配的请求直接报错，避免测试访问真实网络。
	server.listen({ onUnhandledRequest: "error" });
});

beforeEach(() => {
	configureApiClient({ baseUrl: TEST_API_BASE_URL });
});

afterEach(() => {
	// 没有开启 Vitest 的 globals，Testing Library 不会自动 cleanup。
	cleanup();
	server.resetHandlers();
	resetStore();
	resetApiClientConfig();
});

afterAll(() => {
	server.close();
});
