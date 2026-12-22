import { afterAll, afterEach, beforeAll, expect, it } from "vitest";

import { configureApiClient, resetApiClientConfig } from "../custom-fetch";
import {
	getListAgentsUrl,
	getMatchingAgentCount,
	listAgents,
	listTaskMatchedAgents,
	listUsedAgents,
} from "../generated";
import { createMockAccessToken, MOCK_USER } from "./auth";
import { countMatchingAgents, sortMatchedAgents } from "./matching";
import { server } from "./node";
import type { MockAgentRecord, MockDatabase } from "./seed";
import { createSeedDatabase } from "./seed";
import { resetStore } from "./store";

const API_BASE_URL = "http://localhost:8080";
const API_PREFIX = `${API_BASE_URL}/api/v1`;
const MOCK_USER_HEADERS = {
	Authorization: `Bearer ${createMockAccessToken(MOCK_USER.id)}`,
};
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const MAX_PAGE_SIZE = 100;
const SMALL_PAGE_SIZE = 5;
const MATCHING_TAG_LIMIT = 5;

/** 测试只读取种子，不修改；种子是确定的，和 mock store 里的初始数据相同。 */
const seed: MockDatabase = createSeedDatabase();

const listedAgents = seed.agents.filter((agent) => agent.status === "listed");

const requireValue = <T>(value: T | undefined, description: string): T => {
	if (value === undefined) {
		throw new Error(`Seed has no ${description}.`);
	}
	return value;
};

const findAgent = (
	predicate: (agent: MockAgentRecord) => boolean,
	description: string
): MockAgentRecord => requireValue(seed.agents.find(predicate), description);

const isUsedByMockUser = (agentId: string): boolean =>
	seed.usedAgents.some(
		(record) => record.userId === MOCK_USER.id && record.agentId === agentId
	);

const sameIds = (left: readonly string[], right: readonly string[]) =>
	[...left].sort().join() === [...right].sort().join();

beforeAll(() => {
	server.listen({ onUnhandledRequest: "error" });
	configureApiClient({ baseUrl: API_BASE_URL });
});

afterEach(() => {
	server.resetHandlers();
	resetStore();
});

afterAll(() => {
	server.close();
	resetApiClientConfig();
});

/** 找到被至少两个上架 Agent 同时拥有、又不是所有同类 Agent 都有的两个 Tag，用来验证 AND 语义。 */
const findTagPair = (): {
	expectedIds: string[];
	tagIds: [string, string];
} => {
	for (const agent of listedAgents) {
		const [first, second] = agent.tagIds;
		if (first === undefined || second === undefined) {
			continue;
		}
		const withBoth = listedAgents.filter(
			(candidate) =>
				candidate.tagIds.includes(first) && candidate.tagIds.includes(second)
		);
		const withFirst = listedAgents.filter((candidate) =>
			candidate.tagIds.includes(first)
		);
		if (withBoth.length < withFirst.length) {
			return {
				tagIds: [first, second],
				expectedIds: withBoth.map((candidate) => candidate.id),
			};
		}
	}
	throw new Error("Seed has no tag pair that narrows the agent list.");
};

it("filters /agents by tagIds with AND semantics", async () => {
	const { tagIds, expectedIds } = findTagPair();

	const response = await fetch(
		`${API_PREFIX}/agents?tagIds=${tagIds.join(",")}&pageSize=${MAX_PAGE_SIZE}`
	);
	const page = await response.json();

	expect(response.status).toBe(200);
	expect(
		sameIds(
			page.items.map((item: { id: string }) => item.id),
			expectedIds
		)
	).toBe(true);
	expect(page.total).toBe(expectedIds.length);
});

it("splits tagIds sent with an encoded comma (a%2Cb)", async () => {
	const { tagIds, expectedIds } = findTagPair();
	// 生成的客户端把数组拼成 `a,b` 后经 `URLSearchParams` 序列化，逗号被编码为 `%2C`。
	const params = { tagIds, pageSize: MAX_PAGE_SIZE };

	expect(getListAgentsUrl(params)).toContain(tagIds.join("%2C"));
	const page = await listAgents(params);

	expect(
		sameIds(
			page.items.map((item) => item.id),
			expectedIds
		)
	).toBe(true);
});

it("filters /agents by freeOnly", async () => {
	const page = await listAgents({ freeOnly: true, pageSize: MAX_PAGE_SIZE });
	const expectedCount = listedAgents.filter((agent) => agent.isFree).length;

	expect(page.total).toBe(expectedCount);
	expect(page.items.every((item) => item.isFree)).toBe(true);
});

it("searches /agents by keyword in name and description, ignoring case", async () => {
	const agent = requireValue(listedAgents[0], "listed agent");

	const byName = await listAgents({ keyword: agent.name.toUpperCase() });
	const byDescription = await listAgents({
		keyword: agent.description.slice(0, 30).toLowerCase(),
	});

	expect(byName.items.map((item) => item.id)).toContain(agent.id);
	expect(byDescription.items.map((item) => item.id)).toContain(agent.id);
	expect(byName.total).toBeLessThan(listedAgents.length);
});

it("paginates /agents and reports the total", async () => {
	const firstPage = await listAgents({ page: 1, pageSize: SMALL_PAGE_SIZE });
	const secondPage = await listAgents({ page: 2, pageSize: SMALL_PAGE_SIZE });

	expect(secondPage).toMatchObject({
		page: 2,
		pageSize: SMALL_PAGE_SIZE,
		total: listedAgents.length,
	});
	expect(secondPage.items).toHaveLength(SMALL_PAGE_SIZE);
	const firstIds = new Set(firstPage.items.map((item) => item.id));
	expect(secondPage.items.some((item) => firstIds.has(item.id))).toBe(false);
});

const anyAgentId = requireValue(seed.agents[0], "agent").id;
const anyTask = requireValue(seed.tasks[0], "task");

it.each([
	["GET", "/me/agents"],
	["GET", `/me/agents/${anyAgentId}`],
	["POST", "/agents"],
	["PATCH", `/agents/${anyAgentId}`],
	["PATCH", `/agents/${anyAgentId}/status`],
	["GET", "/me/used-agents"],
	["PUT", `/me/used-agents/${anyAgentId}`],
	["DELETE", `/me/used-agents/${anyAgentId}`],
	["GET", "/me/tasks"],
	["POST", "/tasks"],
	["GET", `/tasks/${anyTask.id}/results`],
	["POST", `/tasks/${anyTask.id}/results/${UNKNOWN_ID}/select-final`],
])("returns 401 for %s %s without a token", async (method, path) => {
	const response = await fetch(`${API_PREFIX}${path}`, {
		method,
		headers: { "Content-Type": "application/json" },
		body: method === "GET" || method === "DELETE" ? undefined : "{}",
	});

	expect(response.status).toBe(401);
});

it("returns 403 when a non-publisher reads task results", async () => {
	const otherUsersTask = requireValue(
		seed.tasks.find((task) => task.ownerId !== MOCK_USER.id),
		"task owned by another user"
	);

	const response = await fetch(
		`${API_PREFIX}/tasks/${otherUsersTask.id}/results`,
		{ headers: MOCK_USER_HEADERS }
	);

	expect(response.status).toBe(403);
});

/** 找一组分类 + Tag，使得同时有上架和已下架的 Agent 满足它，用来验证匹配数量只计上架的。 */
const findCriteriaWithUnlistedMatch = (): {
	categoryId: string;
	expectedCount: number;
	tagIds: string[];
} => {
	for (const unlisted of seed.agents) {
		const [tagId] = unlisted.tagIds;
		if (unlisted.status !== "unlisted" || tagId === undefined) {
			continue;
		}
		const expectedCount = listedAgents.filter(
			(agent) =>
				agent.categoryId === unlisted.categoryId && agent.tagIds.includes(tagId)
		).length;
		if (expectedCount > 0) {
			return {
				categoryId: unlisted.categoryId,
				tagIds: [tagId],
				expectedCount,
			};
		}
	}
	throw new Error(
		"Seed has no criteria matched by both listed and unlisted agents."
	);
};

it("counts only listed matches from GET /agents/matching-count", async () => {
	const { categoryId, tagIds, expectedCount } = findCriteriaWithUnlistedMatch();

	// 经生成的客户端请求，同时验证路由没有被 `/agents/:agentId` 抢先匹配。
	const result = await getMatchingAgentCount({ categoryId, tagIds });

	expect(result).toEqual({ count: expectedCount });
});

it("returns established matches including agents unlisted later, in ranking order", async () => {
	const task = requireValue(
		seed.tasks.find((candidate) =>
			candidate.matchedAgentIds.some(
				(agentId) =>
					seed.agents.find((agent) => agent.id === agentId)?.status ===
					"unlisted"
			)
		),
		"task matched with an unlisted agent"
	);
	const expectedOrder = sortMatchedAgents(
		seed.agents.filter((agent) => task.matchedAgentIds.includes(agent.id)),
		task.tagIds
	).map((agent) => agent.id);

	const page = await listTaskMatchedAgents(task.id, {
		pageSize: MAX_PAGE_SIZE,
	});

	expect(page.items.map((item) => item.id)).toEqual(expectedOrder);
});

const putUsedAgent = (agentId: string, headers: HeadersInit = {}) =>
	fetch(`${API_PREFIX}/me/used-agents/${agentId}`, { method: "PUT", headers });

it("returns 401 from PUT /me/used-agents/{agentId} without a token", async () => {
	const response = await putUsedAgent(anyAgentId);

	expect(response.status).toBe(401);
});

it("returns 404 from PUT /me/used-agents/{agentId} for an unknown agent", async () => {
	const response = await putUsedAgent(UNKNOWN_ID, MOCK_USER_HEADERS);

	expect(response.status).toBe(404);
});

it.each([
	[
		"a paid agent",
		() =>
			findAgent(
				(agent) => !agent.isFree && agent.status === "listed",
				"paid listed agent"
			),
	],
	[
		"an unlisted agent",
		() =>
			findAgent(
				(agent) =>
					agent.isFree &&
					agent.status === "unlisted" &&
					!isUsedByMockUser(agent.id),
				"free unlisted agent"
			),
	],
])(
	"returns 409 from PUT /me/used-agents/{agentId} for %s",
	async (_description, pickAgent) => {
		const response = await putUsedAgent(pickAgent().id, MOCK_USER_HEADERS);

		expect(response.status).toBe(409);
	}
);

it("returns 204 from PUT /me/used-agents/{agentId} for a free listed agent, also when repeated", async () => {
	const agent = findAgent(
		(candidate) =>
			candidate.isFree &&
			candidate.status === "listed" &&
			!isUsedByMockUser(candidate.id),
		"free listed agent not used yet"
	);

	const first = await putUsedAgent(agent.id, MOCK_USER_HEADERS);
	const second = await putUsedAgent(agent.id, MOCK_USER_HEADERS);
	const usedAgents = await listUsedAgents(
		{ pageSize: MAX_PAGE_SIZE },
		{ headers: MOCK_USER_HEADERS }
	);

	expect(first.status).toBe(204);
	expect(second.status).toBe(204);
	expect(usedAgents.items.filter((item) => item.id === agent.id)).toHaveLength(
		1
	);
});

const postTask = (body: unknown) =>
	fetch(`${API_PREFIX}/tasks`, {
		method: "POST",
		headers: { ...MOCK_USER_HEADERS, "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});

const DEMO_TASK_INPUT = {
	title: "Demo task with matches",
	description: "A demo task used to check generated results in the mock API.",
	budget: "10",
	deadline: null,
} as const;

it("generates a text and a link result for the top two matched agents of a new task", async () => {
	const { tagIds } = findTagPair();
	const categoryId = requireValue(
		listedAgents.find((agent) => agent.tagIds.includes(tagIds[0]))?.categoryId,
		"category of the tag pair"
	);
	const created = await postTask({ ...DEMO_TASK_INPUT, categoryId, tagIds });
	const task = await created.json();
	expect(created.status).toBe(201);
	expect(task.status).toBe("in_progress");

	const matched = await listTaskMatchedAgents(task.id, {
		pageSize: MAX_PAGE_SIZE,
	});
	const response = await fetch(`${API_PREFIX}/tasks/${task.id}/results`, {
		headers: MOCK_USER_HEADERS,
	});
	const results = await response.json();

	expect(response.status).toBe(200);
	// 按提交时间从新到旧：第 2 名的链接结果在前，第 1 名的文字结果在后。
	expect(
		results.items.map((item: { agent: { id: string } }) => item.agent.id)
	).toEqual(
		matched.items
			.slice(0, 2)
			.map((agent) => agent.id)
			.reverse()
	);
	expect(
		results.items.map((item: { contentType: string }) => item.contentType)
	).toEqual(["link", "text"]);
	for (const item of results.items) {
		expect(Date.parse(item.submittedAt)).toBeGreaterThan(
			Date.parse(task.createdAt)
		);
		expect(item.isFinal).toBe(false);
	}
});

it("creates no demo results when a new task has no matches", async () => {
	const criteria = requireValue(
		seed.categories
			.map((category) => ({
				categoryId: category.id,
				tagIds: category.tags.slice(0, MATCHING_TAG_LIMIT).map((tag) => tag.id),
			}))
			.find((candidate) => countMatchingAgents(seed.agents, candidate) === 0),
		"tag combination without matches"
	);
	const created = await postTask({ ...DEMO_TASK_INPUT, ...criteria });
	const task = await created.json();
	const response = await fetch(`${API_PREFIX}/tasks/${task.id}/results`, {
		headers: MOCK_USER_HEADERS,
	});
	const results = await response.json();

	expect(task.status).toBe("pending_match");
	expect(results.total).toBe(0);
});

it("selects a final result once and returns 409 afterwards", async () => {
	const task = requireValue(
		seed.tasks.find(
			(candidate) =>
				candidate.ownerId === MOCK_USER.id && candidate.status === "in_progress"
		),
		"in-progress task of the mock user"
	);
	const [first, second] = seed.results.filter(
		(result) => result.taskId === task.id
	);
	if (!(first && second)) {
		throw new Error("Seed task has fewer than two results.");
	}
	const select = (resultId: string) =>
		fetch(`${API_PREFIX}/tasks/${task.id}/results/${resultId}/select-final`, {
			method: "POST",
			headers: MOCK_USER_HEADERS,
		});

	const firstResultPage = async () => {
		const response = await fetch(
			`${API_PREFIX}/tasks/${task.id}/results?pageSize=1`,
			{
				headers: MOCK_USER_HEADERS,
			}
		);
		return await response.json();
	};
	const before = await firstResultPage();
	expect(before.items[0]?.id).not.toBe(first.id);
	const selected = await select(first.id);
	const updated = await selected.json();
	const again = await select(second.id);
	const after = await firstResultPage();

	expect(selected.status).toBe(200);
	expect(updated).toMatchObject({
		status: "completed",
		finalResultId: first.id,
	});
	expect(again.status).toBe(409);
	expect(after.items).toMatchObject([{ id: first.id, isFinal: true }]);
	expect(after.total).toBe(before.total);
});
