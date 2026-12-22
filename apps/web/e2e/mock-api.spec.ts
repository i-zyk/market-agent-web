import { expect, test } from "@playwright/test";

import { E2E_API_URL } from "./constants";

const AGENT_MARKET_URL = /\/agents$/u;

test("serves the app with the mock API in the browser", async ({ page }) => {
	await page.goto("/");
	await expect(page).toHaveURL(AGENT_MARKET_URL);

	// MockGate 在 MSW worker 启动后才渲染页面。
	await expect(
		page.getByRole("heading", { level: 1, name: "Agent Market" })
	).toBeVisible();

	// 请求发往构建时配置的 API 地址（跨域、不可解析），只有 Service Worker 能回答。
	const response = await page.evaluate(async (apiUrl) => {
		const result = await fetch(`${apiUrl}/api/v1/categories`);
		const body: unknown = await result.json();
		return { status: result.status, isList: Array.isArray(body) };
	}, E2E_API_URL);
	expect(response).toEqual({ status: 200, isList: true });
});
