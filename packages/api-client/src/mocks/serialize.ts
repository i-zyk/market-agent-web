/**
 * 把 mock store 里的记录转换为接口响应。
 *
 * `ownedByMe`、`usedByMe`、`isFinal` 以及分类、Tag、Agent 名称的展开都在这里按当前用户和
 * 其他记录计算，store 里只保存记录本身。
 */
import type { AgentDetail } from "../generated/model/agentDetail";
import type { AgentSummary } from "../generated/model/agentSummary";
import type { CategoryRef } from "../generated/model/categoryRef";
import type { OwnedAgent } from "../generated/model/ownedAgent";
import type { Tag } from "../generated/model/tag";
import type { Task } from "../generated/model/task";
import type { TaskResult } from "../generated/model/taskResult";
import type {
	MockAgentRecord,
	MockTaskRecord,
	MockTaskResultRecord,
} from "./seed";
import type { ReadonlyMockDatabase } from "./store";

type AgentRecord = Readonly<MockAgentRecord>;
type TaskRecord = Readonly<MockTaskRecord>;

/** 一次请求内用到的索引，避免在循环里反复查找。 */
export interface MockLookup {
	agentById: ReadonlyMap<string, AgentRecord>;
	categoryById: ReadonlyMap<string, CategoryRef>;
	tagById: ReadonlyMap<string, Tag>;
	/** 当前用户在用的 Agent ID；未登录时为空。 */
	usedAgentIds: ReadonlySet<string>;
	/** 当前用户 ID；未登录时为 `null`。 */
	userId: string | null;
}

export const createLookup = (
	database: ReadonlyMockDatabase,
	userId: string | null
): MockLookup => {
	const categoryById = new Map<string, CategoryRef>();
	const tagById = new Map<string, Tag>();
	for (const category of database.categories) {
		categoryById.set(category.id, { id: category.id, name: category.name });
		for (const tag of category.tags) {
			tagById.set(tag.id, { ...tag });
		}
	}
	const usedAgentIds = new Set(
		database.usedAgents
			.filter((record) => record.userId === userId)
			.map((record) => record.agentId)
	);
	return {
		agentById: new Map(database.agents.map((agent) => [agent.id, agent])),
		categoryById,
		tagById,
		usedAgentIds,
		userId,
	};
};

const toCategoryRef = (lookup: MockLookup, categoryId: string): CategoryRef =>
	lookup.categoryById.get(categoryId) ?? { id: categoryId, name: "" };

/** 按记录里的顺序展开 Tag；已不存在的 Tag 被忽略。 */
const toTags = (lookup: MockLookup, tagIds: readonly string[]): Tag[] =>
	tagIds.flatMap((tagId) => {
		const tag = lookup.tagById.get(tagId);
		return tag ? [{ ...tag }] : [];
	});

export const toAgentSummary = (
	lookup: MockLookup,
	agent: AgentRecord
): AgentSummary => ({
	id: agent.id,
	name: agent.name,
	category: toCategoryRef(lookup, agent.categoryId),
	tags: toTags(lookup, agent.tagIds),
	description: agent.description,
	payoutAddress: agent.payoutAddress,
	isFree: agent.isFree,
	listedAt: agent.listedAt,
});

/** Agent 详情：不含接口地址（endpoint）。 */
export const toAgentDetail = (
	lookup: MockLookup,
	agent: AgentRecord
): AgentDetail => ({
	...toAgentSummary(lookup, agent),
	authorDescription: agent.authorDescription,
	status: agent.status,
	ownedByMe: lookup.userId !== null && agent.ownerId === lookup.userId,
	usedByMe: lookup.usedAgentIds.has(agent.id),
});

/** 作者本人看到的 Agent，含接口地址；调用方负责确认当前用户是作者。 */
export const toOwnedAgent = (
	lookup: MockLookup,
	agent: AgentRecord
): OwnedAgent => ({
	...toAgentDetail(lookup, agent),
	endpoint: agent.endpoint,
});

export const toTask = (lookup: MockLookup, task: TaskRecord): Task => ({
	id: task.id,
	title: task.title,
	category: toCategoryRef(lookup, task.categoryId),
	tags: toTags(lookup, task.tagIds),
	description: task.description,
	budget: task.budget,
	deadline: task.deadline,
	status: task.status,
	createdAt: task.createdAt,
	ownedByMe: lookup.userId !== null && task.ownerId === lookup.userId,
	finalResultId: task.finalResultId,
});

export const toTaskResult = (
	lookup: MockLookup,
	task: TaskRecord,
	result: Readonly<MockTaskResultRecord>
): TaskResult => ({
	id: result.id,
	taskId: result.taskId,
	agent: {
		id: result.agentId,
		name: lookup.agentById.get(result.agentId)?.name ?? "",
	},
	submittedAt: result.submittedAt,
	contentType: result.contentType,
	content: result.content,
	isFinal: task.finalResultId === result.id,
});
