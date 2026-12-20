import { configureApiClient } from "@market-agent-web/api-client/custom-fetch";
import {
	createMockAccessToken,
	MOCK_USER,
} from "@market-agent-web/api-client/mocks/auth";
import type { MockAgentRecord } from "@market-agent-web/api-client/mocks/seed";
import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { vi } from "vitest";

import { AgentDetailView } from "@/components/agent/agent-detail-view";
import { ApiAuthBridge } from "@/components/auth/api-auth-bridge";
import { useAuth } from "@/lib/auth/auth-context";
import { MockAuthProvider } from "@/lib/auth/mock-auth-provider";

/** 与 `MockAuthProvider` 相同的 localStorage 键：写入后挂载即为已登录的测试用户。 */
export const MOCK_AUTH_KEY = "market-agent-web:mock-auth:v1";
export const UNKNOWN_AGENT_ID = "00000000-0000-4000-8000-000000000000";
const AGENT_PATH_PREFIX = "/api/v1/agents/";
const USED_AGENT_PATH_PREFIX = "/api/v1/me/used-agents/";

const seed = createSeedDatabase();

/** 按名称取种子 Agent；种子是确定的，和 mock store 的初始数据相同。 */
export const findSeedAgent = (name: string): MockAgentRecord => {
	const agent = seed.agents.find((candidate) => candidate.name === name);
	if (!agent) {
		throw new Error(`Mock seed has no agent named "${name}".`);
	}
	return agent;
};

/** 种子里该 Agent 全部 Tag 的名称，用来断言详情页展示了全部 Tag。 */
export const seedTagNames = (agent: MockAgentRecord): string[] => {
	const category = seed.categories.find(({ id }) => id === agent.categoryId);
	return agent.tagIds.map((tagId) => {
		const tag = category?.tags.find(({ id }) => id === tagId);
		if (!tag) {
			throw new Error(`Mock seed has no tag "${tagId}".`);
		}
		return tag.name;
	});
};

export const seedCategoryName = (agent: MockAgentRecord): string => {
	const category = seed.categories.find(({ id }) => id === agent.categoryId);
	if (!category) {
		throw new Error(`Mock seed has no category "${agent.categoryId}".`);
	}
	return category.name;
};

/**
 * 挂载前就以测试用户登录：写入模拟登录会话，并预先注入 token 获取函数，让详情的
 * 第一次请求就带上 token（`ApiAuthBridge` 要等 `MockAuthProvider` 就绪后才注入），
 * 页面上渲染出来的始终是登录后的数据。vitest.setup.ts 每个用例后会重置接口客户端配置。
 */
export const signInMockUser = (): void => {
	localStorage.setItem(MOCK_AUTH_KEY, MOCK_USER.id);
	configureApiClient({
		getAccessToken: () => createMockAccessToken(MOCK_USER.id),
	});
};

export const signOutMockUser = (): void => {
	localStorage.removeItem(MOCK_AUTH_KEY);
};

export const isAgentDetailRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	agentId: string
): boolean =>
	typeof input === "string" &&
	new URL(input).pathname === `${AGENT_PATH_PREFIX}${agentId}` &&
	(init?.method ?? "GET") === "GET";

export const isAddUsedAgentRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	agentId: string
): boolean =>
	typeof input === "string" &&
	new URL(input).pathname === `${USED_AGENT_PATH_PREFIX}${agentId}` &&
	init?.method === "PUT";

type FetchHandler = (
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	mswFetch: typeof fetch
) => Promise<Response>;

/** 拦截全局 fetch；`handler` 可以改写响应，或调用 `mswFetch` 交给 MSW mock 处理。 */
export const interceptFetch = (handler: FetchHandler) => {
	const mswFetch = globalThis.fetch;
	return vi
		.spyOn(globalThis, "fetch")
		.mockImplementation((input, init) => handler(input, init, mswFetch));
};

/** 只记录请求、不改写响应的 fetch 监听，返回值的 `mock.calls` 可用来数请求。 */
export const spyOnFetch = () =>
	interceptFetch((input, init, mswFetch) => mswFetch(input, init));

export const LOG_OUT_LABEL = "Test log out";

/** 测试用的登出按钮：模拟用户在请求进行中从用户菜单登出。 */
export const TestLogoutButton = () => {
	const { logout } = useAuth();
	const handleClick = async () => {
		await logout();
	};
	return (
		<button onClick={handleClick} type="button">
			{LOG_OUT_LABEL}
		</button>
	);
};

/**
 * 按应用里的方式组装详情页：`MockAuthProvider`（模拟登录）+ `ApiAuthBridge`（注入 token、
 * 登录后重置查询）+ `AgentDetailView`。重试不等待，避免 500 用例等待默认的指数退避。
 */
export const renderAgentDetail = (agentId: string, extra?: ReactNode) => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0 } },
	});
	const { rerender } = render(<AgentDetailView agentId={agentId} />, {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>
				<MockAuthProvider>
					<ApiAuthBridge />
					{children}
					{extra}
				</MockAuthProvider>
			</QueryClientProvider>
		),
	});
	return { queryClient, leaveDetail: () => rerender(null) };
};
