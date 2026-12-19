import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		include: ["src/**/*.test.ts"],
		// msw 在 Node 中创建 CookieStore 时会访问全局 localStorage；Node 25+ 未传
		// `--localstorage-file` 时会因此打印 ExperimentalWarning。测试不需要 Node 的
		// Web Storage（mock store 在没有 window 时只保存在内存里），直接关闭。
		execArgv: ["--no-experimental-webstorage"],
	},
});
