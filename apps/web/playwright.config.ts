import { defineConfig, devices } from "@playwright/test";

import { E2E_API_URL } from "./e2e/constants";

/** 端到端测试单独用一个端口，避免和 `pnpm dev:web`（3001）冲突。 */
const E2E_PORT = 3100;
const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;
/** 生产构建较慢，给 webServer 足够的启动时间。 */
const WEB_SERVER_TIMEOUT_MS = 300_000;

const isCi = Boolean(process.env.CI);

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: isCi,
	retries: isCi ? 2 : 0,
	reporter: isCi ? "github" : "list",
	use: {
		baseURL: E2E_BASE_URL,
		trace: "on-first-retry",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
	webServer: {
		// mock 模式的生产构建：MSW 在浏览器里响应全部接口，不需要启动后端。
		command: `pnpm exec next build && pnpm exec next start --port ${E2E_PORT}`,
		url: E2E_BASE_URL,
		reuseExistingServer: false,
		timeout: WEB_SERVER_TIMEOUT_MS,
		env: {
			NEXT_PUBLIC_API_MOCK: "true",
			NEXT_PUBLIC_API_URL: E2E_API_URL,
		},
	},
});
