import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { AgentDetailView } from "@/components/agent/agent-detail-view";
import type { AuthState } from "@/lib/auth/auth-context";
import { AuthContext } from "@/lib/auth/auth-context";
import { formatDate } from "@/lib/format";

import {
	findSeedAgent,
	interceptFetch,
	isAgentDetailRequest,
	renderAgentDetail,
	seedCategoryName,
	seedTagNames,
	signInMockUser,
	signOutMockUser,
	spyOnFetch,
	UNKNOWN_AGENT_ID,
} from "./agent-detail-harness";

const SERVER_ERROR_STATUS = 500;
/** 1 次请求 + `AgentDetailView` 对非 404 错误的 3 次重试。 */
const FAILED_ATTEMPTS = 4;
/** Privy 还在恢复会话时的登录状态。 */
const NOT_READY_AUTH: AuthState = {
	authenticated: false,
	getAccessToken: async () => null,
	login: () => undefined,
	logout: async () => undefined,
	ready: false,
	user: null,
};
const MULTILINE_DESCRIPTION = "<b>First line</b>\nSecond line";

afterEach(() => {
	signOutMockUser();
	vi.restoreAllMocks();
});

const countDetailRequests = (
	fetchSpy: ReturnType<typeof spyOnFetch>,
	agentId: string
): number =>
	fetchSpy.mock.calls.filter(([input, init]) =>
		isAgentDetailRequest(input, init, agentId)
	).length;

it("shows a skeleton, then every public field without the endpoint", async () => {
	const agent = findSeedAgent("Catalog Scribe");
	renderAgentDetail(agent.id);

	expect(screen.getByRole("status").textContent).toBe("Loading agent…");
	expect(
		await screen.findByRole("heading", { level: 1, name: agent.name })
	).toBeTruthy();

	const header = within(screen.getByRole("article"));
	expect(header.getByText("Free", { exact: true })).toBeTruthy();
	expect(header.getByText(seedCategoryName(agent))).toBeTruthy();
	const listedOn = header.getByText(formatDate(agent.listedAt));
	expect(listedOn.getAttribute("dateTime")).toBe(agent.listedAt);

	const description = screen.getByRole("region", { name: "Description" });
	expect(description.textContent).toContain(agent.description);
	const tags = within(screen.getByRole("region", { name: "Tags" }));
	expect(tags.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
		seedTagNames(agent)
	);
	const author = within(screen.getByRole("region", { name: "Author" }));
	expect(author.getByText(agent.authorDescription)).toBeTruthy();
	expect(author.getByText(agent.payoutAddress).tagName).toBe("CODE");
	expect(
		author.getByRole("button", { name: "Copy wallet address" })
	).toBeTruthy();

	expect(screen.getByRole("button", { name: "USE FREE" })).toBeTruthy();
	expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
	expect(screen.queryByText("Unlisted")).toBeNull();
	expect(document.title).toBe(`${agent.name} · Agent Market`);
	expect(document.documentElement.innerHTML).not.toContain(agent.endpoint);
});

it("keeps line breaks in the description and renders it as plain text", async () => {
	const agent = findSeedAgent("Catalog Scribe");
	interceptFetch(async (input, init, mswFetch) => {
		const response = await mswFetch(input, init);
		if (!isAgentDetailRequest(input, init, agent.id)) {
			return response;
		}
		const detail = await response.json();
		return Response.json({ ...detail, description: MULTILINE_DESCRIPTION });
	});
	renderAgentDetail(agent.id);

	const description = await screen.findByRole("region", {
		name: "Description",
	});
	const paragraph = within(description).getByText(
		(_content, element) => element?.textContent === MULTILINE_DESCRIPTION
	);
	expect(paragraph.className).toContain("whitespace-pre-line");
	expect(description.querySelector("b")).toBeNull();
});

it("does not offer USE FREE for a paid agent", async () => {
	const agent = findSeedAgent("Launch Copy Pro");
	renderAgentDetail(agent.id);

	expect(
		await screen.findByRole("heading", { level: 1, name: agent.name })
	).toBeTruthy();
	expect(screen.getByText("Paid", { exact: true })).toBeTruthy();
	expect(screen.queryByRole("button", { name: "USE FREE" })).toBeNull();
	expect(screen.queryByRole("button", { name: "Added" })).toBeNull();
});

it("shows a disabled Added button for an agent the user already uses", async () => {
	signInMockUser();
	const agent = findSeedAgent("Bilingual Bridge");
	renderAgentDetail(agent.id);

	const added = await screen.findByRole("button", { name: "Added" });
	expect(added).toHaveProperty("disabled", true);
	expect(screen.queryByRole("button", { name: "USE FREE" })).toBeNull();
});

it("links the author to the edit page of a listed agent", async () => {
	signInMockUser();
	const listed = findSeedAgent("Mascot Maker");
	renderAgentDetail(listed.id);

	const edit = await screen.findByRole("link", { name: "Edit" });
	expect(edit.getAttribute("href")).toBe(`/agents/${listed.id}/edit`);
	expect(screen.getByRole("button", { name: "USE FREE" })).toBeTruthy();
});

it("shows an unlisted agent to its author with an Unlisted label and no USE FREE", async () => {
	signInMockUser();
	const unlisted = findSeedAgent("Headline Hero");
	renderAgentDetail(unlisted.id);

	const edit = await screen.findByRole("link", { name: "Edit" });
	expect(edit.getAttribute("href")).toBe(`/agents/${unlisted.id}/edit`);
	expect(screen.getByText("Unlisted", { exact: true })).toBeTruthy();
	expect(screen.queryByRole("button", { name: "USE FREE" })).toBeNull();
});

it.each([
	["a signed-in user who is not the author", "Catalog Scribe", true],
	["a guest viewing the author's agent", "Mascot Maker", false],
])("hides Edit from %s", async (_viewer, agentName, signedIn) => {
	if (signedIn) {
		signInMockUser();
	}
	const agent = findSeedAgent(agentName);
	renderAgentDetail(agent.id);

	expect(
		await screen.findByRole("heading", { level: 1, name: agent.name })
	).toBeTruthy();
	expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
});

it.each([
	["an unknown agent", UNKNOWN_AGENT_ID],
	["another author's unlisted agent", findSeedAgent("Headline Hero").id],
])("shows the 404 state for %s after a single request", async (_case, id) => {
	const fetchSpy = spyOnFetch();
	renderAgentDetail(id);

	expect(
		await screen.findByRole("heading", { level: 1, name: "Page not found" })
	).toBeTruthy();
	expect(
		screen
			.getByRole("link", { name: "Back to Agent Market" })
			.getAttribute("href")
	).toBe("/agents");
	expect(document.title).toBe("Not found · Agent Market");
	expect(countDetailRequests(fetchSpy, id)).toBe(1);
});

it("shows an error with Retry after server errors and recovers on retry", async () => {
	const user = userEvent.setup();
	const agent = findSeedAgent("Catalog Scribe");
	let detailRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (isAgentDetailRequest(input, init, agent.id)) {
			detailRequests += 1;
			if (detailRequests <= FAILED_ATTEMPTS) {
				return Response.json(
					{ code: "server_error", message: "Unavailable" },
					{ status: SERVER_ERROR_STATUS }
				);
			}
		}
		return await mswFetch(input, init);
	});
	renderAgentDetail(agent.id);

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Could not load this agent."
	);
	expect(detailRequests).toBe(FAILED_ATTEMPTS);
	await user.click(screen.getByRole("button", { name: "Retry" }));

	expect(
		await screen.findByRole("heading", { level: 1, name: agent.name })
	).toBeTruthy();
	await waitFor(() =>
		expect(document.title).toBe(`${agent.name} · Agent Market`)
	);
});

it("keeps the skeleton and sends no request until the login state is ready", () => {
	const fetchSpy = spyOnFetch();
	const agent = findSeedAgent("Catalog Scribe");
	render(
		<QueryClientProvider client={new QueryClient()}>
			<AuthContext value={NOT_READY_AUTH}>
				<AgentDetailView agentId={agent.id} />
			</AuthContext>
		</QueryClientProvider>
	);

	expect(screen.getByRole("status").textContent).toBe("Loading agent…");
	expect(screen.queryByRole("button", { name: "USE FREE" })).toBeNull();
	expect(countDetailRequests(fetchSpy, agent.id)).toBe(0);
});
