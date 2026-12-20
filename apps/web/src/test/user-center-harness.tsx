import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { ApiAuthBridge } from "@/components/auth/api-auth-bridge";
import { MockAuthProvider } from "@/lib/auth/mock-auth-provider";

const API_PREFIX = "/api/v1/";

/**
 * 按应用里的方式组装个人中心的组件：`MockAuthProvider`（模拟登录）+ `ApiAuthBridge`
 * （注入 token）。失败不重试，加载失败的用例直接看到错误状态。
 */
export const renderWithSession = (ui: ReactNode) => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	render(
		<QueryClientProvider client={queryClient}>
			<MockAuthProvider>
				<ApiAuthBridge />
				{ui}
			</MockAuthProvider>
		</QueryClientProvider>
	);
	return queryClient;
};

/** 请求的路径和方法；只处理接口客户端发出的绝对地址字符串。 */
export const describeRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined
): { method: string; path: string; url: URL } | null => {
	if (typeof input !== "string") {
		return null;
	}
	const url = new URL(input);
	return { method: init?.method ?? "GET", path: url.pathname, url };
};

export const isApiRequest = (input: RequestInfo | URL): boolean =>
	typeof input === "string" && new URL(input).pathname.startsWith(API_PREFIX);

/** 按标题找到列表项（任务行、Agent 行或卡片所在的 `<li>`）。 */
export const findListItem = async (name: string): Promise<HTMLElement> => {
	const heading = await screen.findByRole("heading", { name });
	const item = heading.closest("li");
	if (!item) {
		throw new Error(`"${name}" is not inside a list item.`);
	}
	return item;
};

export const jsonResponse = (body: unknown, status = 200): Response =>
	Response.json(body, { status });

export const serverError = (): Response =>
	jsonResponse({ code: "internal", message: "Something went wrong." }, 500);
