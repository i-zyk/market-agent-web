import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { MatchingCount } from "@/components/task/matching-count";
import { makeQueryClient } from "@/lib/query-client";

import { interceptFetch, spyOnFetch } from "./agent-detail-harness";

const MATCHING_COUNT_PATH = "/api/v1/agents/matching-count";
const SERVER_ERROR_STATUS = 500;
/** 短于 300ms 的防抖时间：这期间不应发出请求。 */
const SHORT_PAUSE_MS = 150;
const AGENT_COUNT_TEXT = /\d+ agents? match/u;

const seed = createSeedDatabase();

const findCategory = (name: string) => {
	const category = seed.categories.find((candidate) => candidate.name === name);
	if (!category) {
		throw new Error(`Mock seed has no category named "${name}".`);
	}
	return category;
};

const tagId = (categoryName: string, tagName: string): string => {
	const tag = findCategory(categoryName).tags.find(
		(candidate) => candidate.name === tagName
	);
	if (!tag) {
		throw new Error(`Mock seed has no tag "${tagName}" in ${categoryName}.`);
	}
	return tag.id;
};

const COPYWRITING = findCategory("Copywriting").id;
const MARKETING_COPY = tagId("Copywriting", "Marketing Copy");
const ENGLISH = tagId("Copywriting", "English");
const CHINESE = tagId("Copywriting", "Chinese");
const EMAIL = tagId("Copywriting", "Email");

const pause = (milliseconds: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, milliseconds);
	});

const isCountRequest = (input: RequestInfo | URL): boolean =>
	typeof input === "string" && new URL(input).pathname === MATCHING_COUNT_PATH;

const countRequests = (spy: ReturnType<typeof spyOnFetch>): URL[] =>
	spy.mock.calls
		.map(([input]) => input)
		.filter(isCountRequest)
		.map((input) => new URL(String(input)));

const requestedTags = (url: URL): string[] =>
	(url.searchParams.get("tagIds") ?? "").split(",").sort();

/** Simulate browser translation replacing text nodes inside the status. */
const wrapStatusText = (status: HTMLElement) => {
	for (const span of status.querySelectorAll("span")) {
		for (const child of Array.from(span.childNodes)) {
			if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) {
				const wrapper = document.createElement("font");
				wrapper.textContent = child.textContent;
				span.replaceChild(wrapper, child);
			}
		}
	}
};

afterEach(() => {
	vi.restoreAllMocks();
	toast.dismiss();
});

/** 用应用里的 QueryClient（带全局错误 toast）渲染，可以断言失败时不弹 toast。 */
const renderCount = (
	categoryId: string,
	tagIds: readonly string[],
	onAdjustTags = vi.fn()
) => {
	const queryClient: QueryClient = makeQueryClient();
	queryClient.setDefaultOptions({ queries: { retryDelay: 0 } });
	const view = (nextCategoryId: string, nextTagIds: readonly string[]) => (
		<QueryClientProvider client={queryClient}>
			<MatchingCount
				categoryId={nextCategoryId}
				onAdjustTags={onAdjustTags}
				tagIds={nextTagIds}
			/>
		</QueryClientProvider>
	);
	const { rerender } = render(view(categoryId, tagIds));
	return (nextCategoryId: string, nextTagIds: readonly string[]) =>
		rerender(view(nextCategoryId, nextTagIds));
};

it("shows nothing and sends no request until a category and a tag are selected", async () => {
	const fetchSpy = spyOnFetch();
	const update = renderCount("", []);
	const status = screen.getByRole("status");

	expect(status.textContent).toBe("");
	update(COPYWRITING, []);
	await pause(SHORT_PAUSE_MS * 3);

	expect(status.textContent).toBe("");
	expect(countRequests(fetchSpy)).toHaveLength(0);
});

it("waits until the selection stops changing for 300ms and shows Checking meanwhile", async () => {
	const fetchSpy = spyOnFetch();
	const update = renderCount("", []);
	const status = screen.getByRole("status");

	update(COPYWRITING, [MARKETING_COPY]);
	expect(status.textContent).toContain("Checking matching agents…");
	await pause(SHORT_PAUSE_MS);
	update(COPYWRITING, [MARKETING_COPY, ENGLISH]);
	await pause(SHORT_PAUSE_MS);
	expect(countRequests(fetchSpy)).toHaveLength(0);
	expect(status.textContent).toContain("Checking matching agents…");

	await waitFor(() => expect(status.textContent).toMatch(AGENT_COUNT_TEXT));
	const requests = countRequests(fetchSpy);
	expect(requests).toHaveLength(1);
	expect(requests[0]?.searchParams.get("categoryId")).toBe(COPYWRITING);
	expect(requestedTags(requests[0] as URL)).toEqual(
		[MARKETING_COPY, ENGLISH].sort()
	);
});

it("shows only the result for the latest selection after quick changes", async () => {
	let release: () => void = () => undefined;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	let firstRequest = true;
	const fetchSpy = interceptFetch(async (input, init, mswFetch) => {
		if (isCountRequest(input) && firstRequest) {
			// 第一次（旧选择）的响应晚于新选择的响应到达。
			firstRequest = false;
			await gate;
		}
		return mswFetch(input, init);
	});
	const update = renderCount(COPYWRITING, [EMAIL]);
	const status = screen.getByRole("status");
	await waitFor(() => expect(countRequests(fetchSpy)).toHaveLength(1));

	update(COPYWRITING, [MARKETING_COPY, ENGLISH]);
	await waitFor(() => expect(status.textContent).toContain("4 agents match"));
	release();
	await pause(SHORT_PAUSE_MS);

	expect(status.textContent).toContain("4 agents match");
	expect(requestedTags(countRequests(fetchSpy)[1] as URL)).toEqual(
		[MARKETING_COPY, ENGLISH].sort()
	);
});

it("offers to adjust tags only when no agent matches", async () => {
	const adjustTags = vi.fn();
	const update = renderCount(COPYWRITING, [EMAIL, CHINESE], adjustTags);
	const status = screen.getByRole("status");

	await waitFor(() => expect(status.textContent).toContain("0 agents match"));
	expect(status.textContent).toContain(
		"Try fewer tags or a different category."
	);
	fireEvent.click(screen.getByRole("button", { name: "Adjust tags" }));
	expect(adjustTags).toHaveBeenCalledOnce();

	update(COPYWRITING, [MARKETING_COPY, ENGLISH]);
	expect(screen.queryByRole("button", { name: "Adjust tags" })).toBeNull();
	await waitFor(() => expect(status.textContent).toContain("4 agents match"));
	expect(screen.queryByRole("button", { name: "Adjust tags" })).toBeNull();
});

it("updates the status when browser translation has wrapped its text", async () => {
	const update = renderCount(COPYWRITING, [EMAIL, CHINESE]);
	const status = screen.getByRole("status");

	await waitFor(() => expect(status.textContent).toContain("0 agents match"));
	wrapStatusText(status);

	update(COPYWRITING, [MARKETING_COPY, ENGLISH]);
	expect(status.textContent).toContain("Checking matching agents…");
	wrapStatusText(status);

	await waitFor(() => expect(status.textContent).toContain("4 agents match"));
	expect(screen.getByRole("status")).toBe(status);
});

it("shows a failure only inside the component, without a global toast", async () => {
	const showError = vi.spyOn(toast, "error");
	interceptFetch((input, init, mswFetch) => {
		if (isCountRequest(input)) {
			return Promise.resolve(
				Response.json(
					{ code: "server_error", message: "Service unavailable" },
					{ status: SERVER_ERROR_STATUS }
				)
			);
		}
		return mswFetch(input, init);
	});
	renderCount(COPYWRITING, [MARKETING_COPY]);
	const status = screen.getByRole("status");

	await waitFor(() =>
		expect(status.textContent).toContain(
			"Could not check how many agents match."
		)
	);
	expect(showError).not.toHaveBeenCalled();
});

it("counts the same agents as the matching rule of requirement 4.1", async () => {
	const criteria = [MARKETING_COPY, ENGLISH];
	// 按需求 4.1 独立计算：上架、同分类、拥有任务的每一个 Tag。
	const expected = seed.agents.filter(
		(agent) =>
			agent.status === "listed" &&
			agent.categoryId === COPYWRITING &&
			criteria.every((id) => agent.tagIds.includes(id))
	).length;
	const unlistedMatch = seed.agents.some(
		(agent) =>
			agent.status !== "listed" &&
			agent.categoryId === COPYWRITING &&
			criteria.every((id) => agent.tagIds.includes(id))
	);
	expect(expected).toBeGreaterThan(0);
	// 种子里有同样满足分类和 Tag、但已下架的 Agent，确认它没有被计入。
	expect(unlistedMatch).toBe(true);

	renderCount(COPYWRITING, criteria);

	await waitFor(() =>
		expect(screen.getByRole("status").textContent).toContain(
			`${expected} agents match`
		)
	);
});
