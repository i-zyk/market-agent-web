import { ENV } from "@/env";

/** `NEXT_PUBLIC_API_MOCK=true` 时由 MSW 在浏览器里响应全部接口，不请求后端。 */
export const isApiMockEnabled = (): boolean => ENV.NEXT_PUBLIC_API_MOCK;

let workerStart: Promise<void> | undefined;

const loadAndStartWorker = async (): Promise<void> => {
	// 动态加载：msw 和 mock 数据只在 mock 模式下进入 bundle，不进入首屏 chunk。
	const { worker } = await import("@market-agent-web/api-client/mocks/browser");
	await worker.start({
		onUnhandledRequest: "bypass",
		serviceWorker: { url: "/mockServiceWorker.js" },
	});
};

/**
 * 启动 MSW worker；重复调用（如 React 严格模式下 effect 执行两次）返回同一个 Promise。
 * 启动失败时清除缓存，下次调用重新尝试。
 */
export const startMockServiceWorker = (): Promise<void> => {
	workerStart ??= loadAndStartWorker().catch((error: unknown) => {
		workerStart = undefined;
		throw error;
	});
	return workerStart;
};
