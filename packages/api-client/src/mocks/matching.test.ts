import { expect, it } from "vitest";

import type { MatchableAgent } from "./matching";
import {
	countExtraTags,
	countMatchingAgents,
	findMatchingAgents,
	isAgentMatch,
	sortMatchedAgents,
} from "./matching";
import { createSeedDatabase } from "./seed";

const COPYWRITING = "category-copywriting";
const DESIGN = "category-design";
const COPY = "tag-copy";
const ENGLISH = "tag-english";
const TRANSLATION = "tag-translation";
const SEO = "tag-seo";
const LISTED_AT = "2026-12-01T00:00:00.000Z";

const createAgent = (
	id: string,
	overrides: Partial<MatchableAgent> = {}
): MatchableAgent => ({
	id,
	categoryId: COPYWRITING,
	tagIds: [COPY, ENGLISH],
	listedAt: LISTED_AT,
	status: "listed",
	...overrides,
});

const TASK_CRITERIA = { categoryId: COPYWRITING, tagIds: [COPY, ENGLISH] };

it("matches the example from requirement 4.1", () => {
	const agentA = createAgent("agent-a", {
		tagIds: [COPY, ENGLISH, TRANSLATION],
	});
	const agentB = createAgent("agent-b", { tagIds: [COPY] });

	expect(isAgentMatch(agentA, TASK_CRITERIA)).toBe(true);
	expect(isAgentMatch(agentB, TASK_CRITERIA)).toBe(false);
	expect(findMatchingAgents([agentA, agentB], TASK_CRITERIA)).toEqual([agentA]);
});

it("does not match agents from another category", () => {
	const designAgent = createAgent("agent-design", { categoryId: DESIGN });

	expect(isAgentMatch(designAgent, TASK_CRITERIA)).toBe(false);
	expect(countMatchingAgents([designAgent], TASK_CRITERIA)).toBe(0);
});

it("does not create new matches with unlisted agents or count them", () => {
	const listed = createAgent("agent-listed");
	const unlisted = createAgent("agent-unlisted", { status: "unlisted" });

	expect(isAgentMatch(unlisted, TASK_CRITERIA)).toBe(false);
	expect(findMatchingAgents([listed, unlisted], TASK_CRITERIA)).toEqual([
		listed,
	]);
	expect(countMatchingAgents([listed, unlisted], TASK_CRITERIA)).toBe(1);
});

it("keeps unlisted agents when sorting established matches", () => {
	const listed = createAgent("agent-listed");
	const unlisted = createAgent("agent-unlisted", { status: "unlisted" });

	expect(
		sortMatchedAgents([unlisted, listed], TASK_CRITERIA.tagIds)
	).toHaveLength(2);
});

it("counts extra tags once per tag", () => {
	const agent = createAgent("agent", {
		tagIds: [COPY, ENGLISH, SEO, SEO, TRANSLATION],
	});

	expect(countExtraTags(agent, TASK_CRITERIA.tagIds)).toBe(2);
});

it("sorts by extra tag count, then by listing time from newest to oldest", () => {
	const twoExtraNewest = createAgent("agent-two-extra", {
		tagIds: [COPY, ENGLISH, SEO, TRANSLATION],
		listedAt: "2026-12-10T00:00:00.000Z",
	});
	const exactOlder = createAgent("agent-exact-older", {
		listedAt: "2026-12-01T00:00:00.000Z",
	});
	const exactNewer = createAgent("agent-exact-newer", {
		listedAt: "2026-12-05T00:00:00.000Z",
	});
	const oneExtra = createAgent("agent-one-extra", {
		tagIds: [COPY, ENGLISH, SEO],
		listedAt: "2026-11-01T00:00:00.000Z",
	});
	const agents = Object.freeze([
		twoExtraNewest,
		exactOlder,
		oneExtra,
		exactNewer,
	]);

	const sorted = sortMatchedAgents(agents, TASK_CRITERIA.tagIds);

	expect(sorted.map((agent) => agent.id)).toEqual([
		"agent-exact-newer",
		"agent-exact-older",
		"agent-one-extra",
		"agent-two-extra",
	]);
	expect(sorted).not.toBe(agents);
});

it("keeps the seed task matches consistent with requirement 4.1", () => {
	const { agents, tasks } = createSeedDatabase();
	// 已建立的匹配包含之后下架的 Agent，所以按「忽略上架状态」的规则核对。
	const asListed = agents.map((agent) => ({
		...agent,
		status: "listed" as const,
	}));

	for (const task of tasks) {
		const expectedIds = findMatchingAgents(asListed, task)
			.map((agent) => agent.id)
			.sort();

		expect([...task.matchedAgentIds].sort()).toEqual(expectedIds);
	}
});
