import { server } from "@market-agent-web/api-client/mocks/node";
import { afterEach, expect, it, vi } from "vitest";

/** 与 setup 里的默认地址不同，用来确认请求确实用了 `ENV.NEXT_PUBLIC_API_URL`。 */
const CONFIGURED_API_URL = "http://api.configured.test";

vi.mock("@/env", () => ({
	ENV: {
		NEXT_PUBLIC_API_MOCK: false,
		NEXT_PUBLIC_API_URL: CONFIGURED_API_URL,
		NODE_ENV: "test",
	},
}));

afterEach(() => {
	server.events.removeAllListeners();
});

it("configures the API client with NEXT_PUBLIC_API_URL when Providers loads", async () => {
	const requestUrls: string[] = [];
	server.events.on("request:start", ({ request }) => {
		requestUrls.push(request.url);
	});

	// 重新加载模块：setup 的 beforeEach 改过接口客户端配置，这里只保留 Providers 模块顶层做的配置。
	vi.resetModules();
	await import("@/components/providers");
	const { listCategories } = await import("@market-agent-web/api-client");

	const categories = await listCategories();

	expect(categories.length).toBeGreaterThan(0);
	expect(requestUrls).toEqual([`${CONFIGURED_API_URL}/api/v1/categories`]);
});
