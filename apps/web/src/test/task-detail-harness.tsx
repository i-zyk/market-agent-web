import type {
	MockTaskRecord,
	MockTaskResultRecord,
} from "@market-agent-web/api-client/mocks/seed";
import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";

import { ApiAuthBridge } from "@/components/auth/api-auth-bridge";
import { TaskDetailView } from "@/components/task/task-detail-view";
import { MockAuthProvider } from "@/lib/auth/mock-auth-provider";

export const UNKNOWN_TASK_ID = "00000000-0000-4000-8000-000000000000";
const TASK_PATH_PREFIX = "/api/v1/tasks/";

const seed = createSeedDatabase();

/** 按标题取种子任务；种子是确定的，和 mock store 的初始数据相同。 */
export const findSeedTask = (title: string): MockTaskRecord => {
	const task = seed.tasks.find((candidate) => candidate.title === title);
	if (!task) {
		throw new Error(`Mock seed has no task titled "${title}".`);
	}
	return task;
};

export const seedTaskResults = (taskId: string): MockTaskResultRecord[] =>
	seed.results.filter((result) => result.taskId === taskId);

export const seedAgentName = (agentId: string): string => {
	const agent = seed.agents.find((candidate) => candidate.id === agentId);
	if (!agent) {
		throw new Error(`Mock seed has no agent "${agentId}".`);
	}
	return agent.name;
};

export const seedTaskTagNames = (task: MockTaskRecord): string[] => {
	const category = seed.categories.find(({ id }) => id === task.categoryId);
	return task.tagIds.map((tagId) => {
		const tag = category?.tags.find(({ id }) => id === tagId);
		if (!tag) {
			throw new Error(`Mock seed has no tag "${tagId}".`);
		}
		return tag.name;
	});
};

export const seedTaskCategoryName = (task: MockTaskRecord): string => {
	const category = seed.categories.find(({ id }) => id === task.categoryId);
	if (!category) {
		throw new Error(`Mock seed has no category "${task.categoryId}".`);
	}
	return category.name;
};

const requestPath = (input: RequestInfo | URL): string | null =>
	typeof input === "string" ? new URL(input).pathname : null;

export const isTaskDetailRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	taskId: string
): boolean =>
	requestPath(input) === `${TASK_PATH_PREFIX}${taskId}` &&
	(init?.method ?? "GET") === "GET";

export const isTaskResultsRequest = (
	input: RequestInfo | URL,
	taskId: string
): boolean => requestPath(input) === `${TASK_PATH_PREFIX}${taskId}/results`;

export const isSelectFinalRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	taskId: string
): boolean =>
	(requestPath(input)?.startsWith(`${TASK_PATH_PREFIX}${taskId}/results/`) ??
		false) &&
	init?.method === "POST";

/**
 * 按应用里的方式组装任务详情页：`MockAuthProvider`（模拟登录）+ `ApiAuthBridge`（注入 token、
 * 登录后重置查询）+ `TaskDetailView`。重试不等待，避免 500 用例等待默认的指数退避。
 */
export const renderTaskDetail = (taskId: string, extra?: ReactNode) => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0 } },
	});
	render(
		<QueryClientProvider client={queryClient}>
			<MockAuthProvider>
				<ApiAuthBridge />
				<TaskDetailView taskId={taskId} />
				{extra}
			</MockAuthProvider>
		</QueryClientProvider>
	);
	return queryClient;
};
