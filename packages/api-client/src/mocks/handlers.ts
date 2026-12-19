/**
 * mock 模式的 MSW handler（仅用于演示和测试）：把 orval 生成的 handler 接到有状态的 store。
 *
 * - 当前用户由 `Authorization: Bearer <mock token>` 的 `sub` 决定，不校验签名；需登录的接口
 *   识别不出用户时返回 401，「可选登录」的接口按未登录处理。
 * - 生成的 handler 只把 resolver 的返回值作为成功响应体，401/403/404/409 等错误由 resolver
 *   抛出 `HttpResponse` 返回（见 `request.ts`）。写操作在 `updateStore` 里校验和修改，抛出错误时
 *   不保留任何修改。
 * - 匹配规则见 `matching.ts`：发布任务和统计数量时按需求 4.1 过滤；已建立的匹配只排序不过滤。
 */
import {
	getCreateAgentMockHandler,
	getGetAgentMockHandler,
	getGetMatchingAgentCountMockHandler,
	getGetMyAgentMockHandler,
	getListAgentsMockHandler,
	getListMyAgentsMockHandler,
	getUpdateAgentMockHandler,
	getUpdateAgentStatusMockHandler,
} from "../generated/endpoints/agents/agents.msw";
import { getListCategoriesMockHandler } from "../generated/endpoints/categories/categories.msw";
import {
	getCreateTaskMockHandler,
	getGetTaskMockHandler,
	getListMyTasksMockHandler,
	getListTaskMatchedAgentsMockHandler,
	getListTaskResultsMockHandler,
	getSelectFinalResultMockHandler,
} from "../generated/endpoints/tasks/tasks.msw";
import {
	getAddUsedAgentMockHandler,
	getListUsedAgentsMockHandler,
	getRemoveUsedAgentMockHandler,
} from "../generated/endpoints/used-agents/used-agents.msw";
import type { FieldError } from "../generated/model/fieldError";
import { TaskStatus } from "../generated/model/taskStatus";
import {
	countMatchingAgents,
	findMatchingAgents,
	sortMatchedAgents,
} from "./matching";
import {
	assertNoFieldErrors,
	compareNewestFirst,
	conflict,
	forbidden,
	notFound,
	paginate,
	readBooleanParam,
	readCurrentUserId,
	readIdListParam,
	readJsonBody,
	readPageRequest,
	readQueryValue,
	readTypedQueryValue,
	requireCurrentUserId,
} from "./request";
import type { MockAgentRecord, MockTaskRecord } from "./seed";
import {
	createLookup,
	toAgentDetail,
	toAgentSummary,
	toOwnedAgent,
	toTask,
	toTaskResult,
} from "./serialize";
import { readStore, updateStore } from "./store";
import {
	validateAgentInput,
	validateAgentStatusInput,
	validateTaskInput,
} from "./validation";

const AGENT_NOT_FOUND = "Agent not found.";
const TASK_NOT_FOUND = "Task not found.";
const KEYWORD_MAX_LENGTH = 100;
const MATCHING_TAG_LIMIT = 5;
const UUID_HEX_LENGTH = 32;
/** UUID v4 的版本位（第 13 个十六进制字符）与变体位（第 17 个）。 */
const UUID_VERSION_INDEX = 12;
const UUID_VARIANT_INDEX = 16;
const UUID_VARIANT_CHARS = "89ab";
const HEX_RADIX = 16;
const UUID_GROUPS = [8, 4, 4, 4, 12] as const;

/**
 * 生成 v4 格式的 UUID。不用 `crypto.randomUUID`：它只在安全上下文（HTTPS、localhost）可用，
 * 通过局域网 IP 打开 mock 演示时会不存在；`crypto.getRandomValues` 没有这个限制。
 */
const createMockId = (): string => {
	const bytes = crypto.getRandomValues(new Uint8Array(UUID_HEX_LENGTH));
	const hex = Array.from(bytes, (byte, index) => {
		if (index === UUID_VERSION_INDEX) {
			return "4";
		}
		if (index === UUID_VARIANT_INDEX) {
			return UUID_VARIANT_CHARS[byte % UUID_VARIANT_CHARS.length];
		}
		return (byte % HEX_RADIX).toString(HEX_RADIX);
	}).join("");
	const groups: string[] = [];
	let offset = 0;
	for (const length of UUID_GROUPS) {
		groups.push(hex.slice(offset, offset + length));
		offset += length;
	}
	return groups.join("-");
};

const newestAgentFirst = (
	left: Readonly<MockAgentRecord>,
	right: Readonly<MockAgentRecord>
): number =>
	compareNewestFirst(
		{ id: left.id, time: left.listedAt },
		{ id: right.id, time: right.listedAt }
	);

const newestTaskFirst = (
	left: Readonly<MockTaskRecord>,
	right: Readonly<MockTaskRecord>
): number =>
	compareNewestFirst(
		{ id: left.id, time: left.createdAt },
		{ id: right.id, time: right.createdAt }
	);

interface OwnedRecord {
	readonly id: string;
	readonly ownerId: string;
}

/** 按 ID 找到记录，不存在时返回 404。传入可修改的表时返回可修改的记录。 */
const findRecord = <Item extends OwnedRecord>(
	records: readonly Item[],
	id: string,
	notFoundMessage: string
): Item =>
	records.find((record) => record.id === id) ?? notFound(notFoundMessage);

/** 找到当前用户拥有的记录：不存在 404，不属于当前用户 403。 */
const findOwnedRecord = <Item extends OwnedRecord>(
	records: readonly Item[],
	{ id, userId }: { id: string; userId: string },
	messages: { forbidden: string; notFound: string }
): Item => {
	const record = findRecord(records, id, messages.notFound);
	if (record.ownerId !== userId) {
		forbidden(messages.forbidden);
	}
	return record;
};

const AGENT_MESSAGES = {
	notFound: AGENT_NOT_FOUND,
	forbidden: "Only the author can manage this agent.",
} as const;

const TASK_MESSAGES = {
	notFound: TASK_NOT_FOUND,
	forbidden: "Only the task publisher can do this.",
} as const;

interface ListAgentsQuery {
	categoryId: string | null;
	freeOnly: boolean;
	keyword: string | null;
	tagIds: string[];
}

const readListAgentsQuery = (
	url: URL,
	fieldErrors: FieldError[]
): ListAgentsQuery => {
	const keyword = readQueryValue(url, "keyword");
	if (keyword !== null && [...keyword].length > KEYWORD_MAX_LENGTH) {
		fieldErrors.push({
			field: "keyword",
			message: `Must be at most ${KEYWORD_MAX_LENGTH} characters.`,
		});
	}
	return {
		categoryId: readQueryValue(url, "categoryId"),
		tagIds: readIdListParam(url, "tagIds"),
		freeOnly: readBooleanParam(url, "freeOnly", fieldErrors),
		keyword: keyword?.toLowerCase() ?? null,
	};
};

/** 市场列表的筛选：分类、Tag（AND 语义）、只看免费、关键字（名称或描述，不区分大小写）。 */
const matchesListAgentsQuery = (
	agent: Readonly<MockAgentRecord>,
	{ categoryId, tagIds, freeOnly, keyword }: ListAgentsQuery
): boolean => {
	if (agent.status !== "listed") {
		return false;
	}
	if (categoryId !== null && agent.categoryId !== categoryId) {
		return false;
	}
	if (freeOnly && !agent.isFree) {
		return false;
	}
	const agentTagIds = new Set(agent.tagIds);
	if (!tagIds.every((tagId) => agentTagIds.has(tagId))) {
		return false;
	}
	return (
		keyword === null ||
		agent.name.toLowerCase().includes(keyword) ||
		agent.description.toLowerCase().includes(keyword)
	);
};

const readMatchingCriteria = (url: URL) => {
	const fieldErrors: FieldError[] = [];
	const categoryId = readQueryValue(url, "categoryId");
	const tagIds = readIdListParam(url, "tagIds");
	if (categoryId === null) {
		fieldErrors.push({ field: "categoryId", message: "Select a category." });
	}
	if (tagIds.length === 0 || tagIds.length > MATCHING_TAG_LIMIT) {
		fieldErrors.push({
			field: "tagIds",
			message: `Select between 1 and ${MATCHING_TAG_LIMIT} tags.`,
		});
	}
	assertNoFieldErrors(fieldErrors);
	return { categoryId: categoryId ?? "", tagIds };
};

const TASK_STATUSES: readonly string[] = Object.values(TaskStatus);

const isTaskStatus = (value: string): value is TaskStatus =>
	TASK_STATUSES.includes(value);

const readTaskStatusFilter = (
	url: URL,
	fieldErrors: FieldError[]
): TaskStatus | null => {
	const status = readTypedQueryValue(url, "status");
	if (status === null) {
		return null;
	}
	if (!isTaskStatus(status)) {
		fieldErrors.push({ field: "status", message: "Unknown task status." });
		return null;
	}
	return status;
};

const categoryHandlers = [
	getListCategoriesMockHandler(() =>
		readStore((database) =>
			database.categories.map((category) => ({
				...category,
				tags: category.tags.map((tag) => ({ ...tag })),
			}))
		)
	),
];

const agentHandlers = [
	getListAgentsMockHandler(({ request }) => {
		const url = new URL(request.url);
		const fieldErrors: FieldError[] = [];
		const query = readListAgentsQuery(url, fieldErrors);
		const pageRequest = readPageRequest(url, fieldErrors);
		assertNoFieldErrors(fieldErrors);
		const userId = readCurrentUserId(request);
		return readStore((database) => {
			const lookup = createLookup(database, userId);
			const agents = database.agents
				.filter((agent) => matchesListAgentsQuery(agent, query))
				.sort(newestAgentFirst);
			return paginate(agents, pageRequest, (agent) =>
				toAgentSummary(lookup, agent)
			);
		});
	}),

	getCreateAgentMockHandler(async ({ request }) => {
		const userId = requireCurrentUserId(request);
		const body = await readJsonBody(request);
		return updateStore((database) => {
			const input = validateAgentInput(body, database.categories);
			const agent: MockAgentRecord = {
				...input,
				id: createMockId(),
				ownerId: userId,
				status: "listed",
				listedAt: new Date().toISOString(),
			};
			// 新上传的放在最前面：`/me/agents` 按数组顺序（创建时间从新到旧）返回。
			database.agents.unshift(agent);
			return toOwnedAgent(createLookup(database, userId), agent);
		});
	}),

	// 必须在 `/agents/:agentId` 之前，否则 `matching-count` 会被当作 agentId。
	getGetMatchingAgentCountMockHandler(({ request }) => {
		const criteria = readMatchingCriteria(new URL(request.url));
		return readStore((database) => ({
			count: countMatchingAgents(database.agents, criteria),
		}));
	}),

	getGetAgentMockHandler(({ request, params }) => {
		const userId = readCurrentUserId(request);
		return readStore((database) => {
			const agent = findRecord(
				database.agents,
				params.agentId,
				AGENT_NOT_FOUND
			);
			// 已下架的 Agent 只有作者本人能看到，其他人按不存在处理。
			if (agent.status !== "listed" && agent.ownerId !== userId) {
				notFound(AGENT_NOT_FOUND);
			}
			return toAgentDetail(createLookup(database, userId), agent);
		});
	}),

	getUpdateAgentMockHandler(async ({ request, params }) => {
		const userId = requireCurrentUserId(request);
		const body = await readJsonBody(request);
		return updateStore((database) => {
			const agent = findOwnedRecord(
				database.agents,
				{ id: params.agentId, userId },
				AGENT_MESSAGES
			);
			Object.assign(agent, validateAgentInput(body, database.categories));
			return toOwnedAgent(createLookup(database, userId), agent);
		});
	}),

	getUpdateAgentStatusMockHandler(async ({ request, params }) => {
		const userId = requireCurrentUserId(request);
		const body = await readJsonBody(request);
		return updateStore((database) => {
			const agent = findOwnedRecord(
				database.agents,
				{ id: params.agentId, userId },
				AGENT_MESSAGES
			);
			const status = validateAgentStatusInput(body);
			// `listedAt` 是最近一次上架时间：从下架改为上架时更新；重复设置为当前状态不改变任何字段。
			if (status !== agent.status) {
				agent.status = status;
				if (status === "listed") {
					agent.listedAt = new Date().toISOString();
				}
			}
			return toOwnedAgent(createLookup(database, userId), agent);
		});
	}),

	getListMyAgentsMockHandler(({ request }) => {
		const userId = requireCurrentUserId(request);
		const fieldErrors: FieldError[] = [];
		const pageRequest = readPageRequest(new URL(request.url), fieldErrors);
		assertNoFieldErrors(fieldErrors);
		return readStore((database) => {
			const lookup = createLookup(database, userId);
			// 数组顺序即创建顺序（新上传的在最前面），包含已下架的 Agent。
			const agents = database.agents.filter(
				(agent) => agent.ownerId === userId
			);
			return paginate(agents, pageRequest, (agent) =>
				toOwnedAgent(lookup, agent)
			);
		});
	}),

	getGetMyAgentMockHandler(({ request, params }) => {
		const userId = requireCurrentUserId(request);
		return readStore((database) =>
			toOwnedAgent(
				createLookup(database, userId),
				findOwnedRecord(
					database.agents,
					{ id: params.agentId, userId },
					AGENT_MESSAGES
				)
			)
		);
	}),
];

const usedAgentHandlers = [
	getListUsedAgentsMockHandler(({ request }) => {
		const userId = requireCurrentUserId(request);
		const fieldErrors: FieldError[] = [];
		const pageRequest = readPageRequest(new URL(request.url), fieldErrors);
		assertNoFieldErrors(fieldErrors);
		return readStore((database) => {
			const lookup = createLookup(database, userId);
			// 按添加时间从新到旧，包含之后被下架的 Agent。
			const agents = database.usedAgents
				.filter((record) => record.userId === userId)
				.sort((left, right) =>
					compareNewestFirst(
						{ id: left.agentId, time: left.addedAt },
						{ id: right.agentId, time: right.addedAt }
					)
				)
				.flatMap((record) => {
					const agent = lookup.agentById.get(record.agentId);
					return agent ? [agent] : [];
				});
			return paginate(agents, pageRequest, (agent) =>
				toAgentDetail(lookup, agent)
			);
		});
	}),

	getAddUsedAgentMockHandler(({ request, params }) => {
		const userId = requireCurrentUserId(request);
		updateStore((database) => {
			const agent = findRecord(
				database.agents,
				params.agentId,
				AGENT_NOT_FOUND
			);
			const alreadyAdded = database.usedAgents.some(
				(record) => record.userId === userId && record.agentId === agent.id
			);
			// 幂等：已添加时直接成功（即使之后被下架）。
			if (alreadyAdded) {
				return;
			}
			if (!agent.isFree || agent.status !== "listed") {
				conflict("Only free agents that are listed can be added.");
			}
			database.usedAgents.push({
				userId,
				agentId: agent.id,
				addedAt: new Date().toISOString(),
			});
		});
	}),

	getRemoveUsedAgentMockHandler(({ request, params }) => {
		const userId = requireCurrentUserId(request);
		// 幂等：未添加时也返回 204；已下架的 Agent 也可以移除。
		updateStore((database) => {
			database.usedAgents = database.usedAgents.filter(
				(record) =>
					!(record.userId === userId && record.agentId === params.agentId)
			);
		});
	}),
];

const taskHandlers = [
	getCreateTaskMockHandler(async ({ request }) => {
		const userId = requireCurrentUserId(request);
		const body = await readJsonBody(request);
		return updateStore((database) => {
			const now = new Date();
			const input = validateTaskInput(body, database.categories, now);
			// 发布时按需求 4.1 建立匹配并保存，之后 Agent 下架也不影响这份匹配。
			const matchedAgentIds = findMatchingAgents(database.agents, input).map(
				(agent) => agent.id
			);
			const task: MockTaskRecord = {
				...input,
				id: createMockId(),
				ownerId: userId,
				status: matchedAgentIds.length > 0 ? "matched" : "pending_match",
				createdAt: now.toISOString(),
				finalResultId: null,
				matchedAgentIds,
			};
			database.tasks.push(task);
			return toTask(createLookup(database, userId), task);
		});
	}),

	getGetTaskMockHandler(({ request, params }) => {
		const userId = readCurrentUserId(request);
		return readStore((database) =>
			toTask(
				createLookup(database, userId),
				findRecord(database.tasks, params.taskId, TASK_NOT_FOUND)
			)
		);
	}),

	getListTaskMatchedAgentsMockHandler(({ request, params }) => {
		const fieldErrors: FieldError[] = [];
		const pageRequest = readPageRequest(new URL(request.url), fieldErrors);
		assertNoFieldErrors(fieldErrors);
		const userId = readCurrentUserId(request);
		return readStore((database) => {
			const task = findRecord(database.tasks, params.taskId, TASK_NOT_FOUND);
			const lookup = createLookup(database, userId);
			// 返回已建立的匹配（包括之后下架的 Agent），只排序、不按上架状态过滤。
			const matchedAgents = task.matchedAgentIds.flatMap((agentId) => {
				const agent = lookup.agentById.get(agentId);
				return agent ? [agent] : [];
			});
			return paginate(
				sortMatchedAgents(matchedAgents, task.tagIds),
				pageRequest,
				(agent) => toAgentSummary(lookup, agent)
			);
		});
	}),

	getListTaskResultsMockHandler(({ request, params }) => {
		const userId = requireCurrentUserId(request);
		const fieldErrors: FieldError[] = [];
		const pageRequest = readPageRequest(new URL(request.url), fieldErrors);
		assertNoFieldErrors(fieldErrors);
		return readStore((database) => {
			const task = findOwnedRecord(
				database.tasks,
				{ id: params.taskId, userId },
				TASK_MESSAGES
			);
			const lookup = createLookup(database, userId);
			// 按提交时间从新到旧。
			const results = database.results
				.filter((result) => result.taskId === task.id)
				.sort((left, right) =>
					compareNewestFirst(
						{ id: left.id, time: left.submittedAt },
						{ id: right.id, time: right.submittedAt }
					)
				);
			return paginate(results, pageRequest, (result) =>
				toTaskResult(lookup, task, result)
			);
		});
	}),

	getSelectFinalResultMockHandler(({ request, params }) => {
		const userId = requireCurrentUserId(request);
		return updateStore((database) => {
			const task = findOwnedRecord(
				database.tasks,
				{ id: params.taskId, userId },
				TASK_MESSAGES
			);
			const result = database.results.find(
				(item) => item.id === params.resultId && item.taskId === task.id
			);
			if (!result) {
				return notFound("Result not found.");
			}
			if (task.status === "completed" || task.status === "closed") {
				return conflict("This task is already completed or closed.");
			}
			task.finalResultId = result.id;
			task.status = "completed";
			return toTask(createLookup(database, userId), task);
		});
	}),

	getListMyTasksMockHandler(({ request }) => {
		const userId = requireCurrentUserId(request);
		const url = new URL(request.url);
		const fieldErrors: FieldError[] = [];
		const status = readTaskStatusFilter(url, fieldErrors);
		const pageRequest = readPageRequest(url, fieldErrors);
		assertNoFieldErrors(fieldErrors);
		return readStore((database) => {
			const lookup = createLookup(database, userId);
			// 按发布时间从新到旧。
			const tasks = database.tasks
				.filter(
					(task) =>
						task.ownerId === userId &&
						(status === null || task.status === status)
				)
				.sort(newestTaskFirst);
			return paginate(tasks, pageRequest, (task) => toTask(lookup, task));
		});
	}),
];

/**
 * 全部 mock handler。顺序与 openapi.yaml 一致：`/agents/matching-count` 在 `/agents/:agentId` 之前。
 * 浏览器用 `browser.ts` 的 worker，Node 测试用 `node.ts` 的 server。
 */
export const handlers = [
	...categoryHandlers,
	...agentHandlers,
	...usedAgentHandlers,
	...taskHandlers,
];
