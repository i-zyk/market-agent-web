import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { AgentMarket } from "@/components/agent/agent-market";

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(window.location.search),
}));

beforeEach(() => {
	window.history.replaceState(null, "", "/agents");
	vi.stubGlobal("matchMedia", () => ({
		addEventListener: vi.fn(),
		matches: true,
		removeEventListener: vi.fn(),
	}));
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const marketTree = (client: QueryClient) => (
	<QueryClientProvider client={client}>
		<AgentMarket />
	</QueryClientProvider>
);

const renderMarket = () => {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	const { rerender } = render(marketTree(client));
	return () => rerender(marketTree(client));
};

it("shows loading cards, then the first 20 listed agents and pagination", async () => {
	renderMarket();
	expect(screen.getByText("Loading agents…")).toBeTruthy();
	expect(await screen.findAllByRole("article")).toHaveLength(20);
	const pages = within(screen.getByRole("navigation", { name: "Pagination" }));
	expect(
		pages.getByRole("link", { name: "Page 1" }).getAttribute("aria-current")
	).toBe("page");
	expect(
		pages.getByRole("link", { name: "Go to next page" }).getAttribute("href")
	).toBe("/agents?page=2");
});

it("uses the category, both tags and the free-only condition from the URL", async () => {
	const category = createSeedDatabase().categories.find(
		({ name }) => name === "Copywriting"
	);
	const tagIds = category?.tags
		.filter(({ name }) => name === "SEO" || name === "Chinese")
		.map(({ id }) => id);
	if (!category || tagIds?.length !== 2) {
		throw new Error("Missing the Copywriting seed category or its tags.");
	}
	const params = new URLSearchParams({
		category: category.id,
		free: "1",
		tags: tagIds.join(","),
	});
	window.history.replaceState(null, "", `/agents?${params}`);
	renderMarket();

	const [card] = await screen.findAllByRole("article");
	expect(screen.getAllByRole("article")).toHaveLength(1);
	expect(
		within(card).getByRole("link", { name: "Catalog Scribe" })
	).toBeTruthy();
	expect(within(card).getByText("Free", { exact: true })).toBeTruthy();
	const tags = within(screen.getByRole("group", { name: "Tags" }));
	expect(
		tags.getByRole("button", { name: "SEO" }).getAttribute("aria-pressed")
	).toBe("true");
	expect(tags.queryByRole("button", { name: "Logo" })).toBeNull();
});

it("clears an empty search and recovers from an out-of-range page", async () => {
	const user = userEvent.setup();
	window.history.replaceState(null, "", "/agents?q=no-such-market-agent");
	const refreshUrl = renderMarket();
	expect(
		await screen.findByText("No agents match these filters.")
	).toBeTruthy();
	await user.click(screen.getByRole("button", { name: "Clear filters" }));
	refreshUrl();
	expect(await screen.findAllByRole("article")).toHaveLength(20);

	window.history.replaceState(null, "", "/agents?page=500&source=shared");
	refreshUrl();
	expect(
		await screen.findByText("There are no agents on this page.")
	).toBeTruthy();
	expect(
		screen.getByRole("link", { name: "Go to page 1" }).getAttribute("href")
	).toBe("/agents?source=shared");
});

it("retries a failed list request and restores the results", async () => {
	const user = userEvent.setup();
	const mswFetch = globalThis.fetch;
	let listRequests = 0;
	vi.spyOn(globalThis, "fetch").mockImplementation(async (input, options) => {
		if (
			typeof input === "string" &&
			new URL(input).pathname === "/api/v1/agents"
		) {
			listRequests += 1;
			if (listRequests === 1) {
				return Response.json(
					{ code: "server_error", message: "Unavailable" },
					{ status: 500 }
				);
			}
		}
		return await mswFetch(input, options);
	});
	renderMarket();

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Could not load the Agent Market."
	);
	await user.click(screen.getByRole("button", { name: "Retry" }));
	expect(await screen.findAllByRole("article")).toHaveLength(20);
	expect(listRequests).toBe(2);
});

it("shows a loading skeleton instead of results from a different search", async () => {
	const refreshUrl = renderMarket();
	expect(await screen.findAllByRole("article")).toHaveLength(20);

	window.history.replaceState(null, "", "/agents?q=product+docs");
	refreshUrl();

	expect(screen.queryAllByRole("article")).toHaveLength(0);
	expect(screen.getByText("Loading agents…")).toBeTruthy();
	expect(
		await screen.findByRole("link", { name: "Bilingual Bridge" })
	).toBeTruthy();
});
