/**
 * mock 模式的派单匹配（需求 4.1，仅用于演示，真实结果以后端为准）。
 *
 * 一个 Agent 能匹配任务，需要同时满足：处于上架状态、与任务同一个行业分类、拥有任务的每一个 Tag。
 * 排序：多余 Tag（Agent 有、任务没要求的 Tag）越少越靠前；数量相同时按上架时间从新到旧。
 *
 * 上架状态只在产生新匹配（发布任务）和统计匹配数量时过滤；任务已建立的匹配
 * （`MockTaskRecord.matchedAgentIds`，包括之后下架的 Agent）用 `sortMatchedAgents` 只排序、不过滤。
 */
import type { MockAgentRecord } from "./seed";

/** 匹配条件：任务（或发布前的表单）选择的分类和 Tag。 */
export interface MatchingCriteria {
	categoryId: string;
	tagIds: readonly string[];
}

/** 匹配和排序用到的 Agent 字段；handler 传入完整记录时原样返回完整记录。 */
export type MatchableAgent = Pick<
	MockAgentRecord,
	"categoryId" | "id" | "listedAt" | "status" | "tagIds"
>;

/** 判断 Agent 是否满足需求 4.1 的匹配条件（上架、同分类、覆盖任务全部 Tag）。 */
export const isAgentMatch = (
	agent: MatchableAgent,
	criteria: MatchingCriteria
): boolean => {
	if (agent.status !== "listed" || agent.categoryId !== criteria.categoryId) {
		return false;
	}
	const agentTagIds = new Set(agent.tagIds);
	return criteria.tagIds.every((tagId) => agentTagIds.has(tagId));
};

/** Agent 有、但任务没有要求的 Tag 数量（重复的 Tag 只算一次）。 */
export const countExtraTags = (
	agent: Pick<MatchableAgent, "tagIds">,
	taskTagIds: readonly string[]
): number => {
	const required = new Set(taskTagIds);
	let extra = 0;
	for (const tagId of new Set(agent.tagIds)) {
		if (!required.has(tagId)) {
			extra += 1;
		}
	}
	return extra;
};

/** 上架时间的毫秒数；无法解析时当作最早，排在最后。 */
const listedAtTime = (agent: Pick<MatchableAgent, "listedAt">): number => {
	const time = Date.parse(agent.listedAt);
	return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
};

/** 按码点比较 ID，不受运行环境的语言设置影响。 */
const compareIds = (left: string, right: string): number => {
	if (left === right) {
		return 0;
	}
	return left < right ? -1 : 1;
};

/**
 * 按需求 4.1 排序，返回新数组，不修改传入的数组，也不按上架状态过滤。
 * 多余 Tag 数和上架时间都相同时按 ID 排序，保证结果稳定（分页时不会因顺序变化而重复或遗漏）。
 */
export const sortMatchedAgents = <Agent extends MatchableAgent>(
	agents: readonly Agent[],
	taskTagIds: readonly string[]
): Agent[] => {
	const ranked = agents.map((agent) => ({
		agent,
		extraTags: countExtraTags(agent, taskTagIds),
		listedAt: listedAtTime(agent),
	}));
	ranked.sort((left, right) => {
		if (left.extraTags !== right.extraTags) {
			return left.extraTags - right.extraTags;
		}
		if (left.listedAt !== right.listedAt) {
			return right.listedAt > left.listedAt ? 1 : -1;
		}
		return compareIds(left.agent.id, right.agent.id);
	});
	return ranked.map(({ agent }) => agent);
};

/** 找出当前能匹配的 Agent 并排序：发布任务时据此建立匹配。 */
export const findMatchingAgents = <Agent extends MatchableAgent>(
	agents: readonly Agent[],
	criteria: MatchingCriteria
): Agent[] =>
	sortMatchedAgents(
		agents.filter((agent) => isAgentMatch(agent, criteria)),
		criteria.tagIds
	);

/** 当前能匹配的 Agent 数量：`GET /agents/matching-count` 使用。 */
export const countMatchingAgents = (
	agents: readonly MatchableAgent[],
	criteria: MatchingCriteria
): number => agents.filter((agent) => isAgentMatch(agent, criteria)).length;
