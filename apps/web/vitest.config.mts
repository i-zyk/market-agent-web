import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		// 与 tsconfig.json 的 `paths` 一致（`@/*` → `src/*`）。
		tsconfigPaths: true,
	},
	test: {
		environment: "jsdom",
		include: ["src/**/*.test.{ts,tsx}"],
		setupFiles: ["./vitest.setup.ts"],
	},
});
