import type { AgentDetail } from "@market-agent-web/api-client";
import {
	getGetAgentQueryKey,
	getGetMyAgentQueryKey,
} from "@market-agent-web/api-client";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { EditAgentPage } from "@/components/agent/edit-agent-page";

import {
	findSeedAgent,
	interceptFetch,
	seedCategoryName,
	seedTagNames,
	signInMockUser,
	signOutMockUser,
	UNKNOWN_AGENT_ID,
} from "./agent-detail-harness";
import { field, renderWithAuth } from "./agent-form-harness";

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

const ownAgent = findSeedAgent("Inbox Ace");
const otherAgent = findSeedAgent("Launch Copy Pro");
const MY_AGENT_PATH = "/api/v1/me/agents/";

beforeEach(() => {
	signInMockUser();
});

afterEach(() => {
	signOutMockUser();
	router.push.mockReset();
	vi.restoreAllMocks();
});

const isUpdateRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined,
	agentId: string
): boolean =>
	typeof input === "string" &&
	new URL(input).pathname === `/api/v1/agents/${agentId}` &&
	init?.method === "PATCH";

const pressedTagNames = () =>
	within(screen.getByRole("group", { name: "Tags" }))
		.getAllByRole("button")
		.filter((button) => button.getAttribute("aria-pressed") === "true")
		.map((button) => button.textContent);

it("prefills every current value, including the endpoint", async () => {
	renderWithAuth(<EditAgentPage agentId={ownAgent.id} />);

	const name = (await screen.findByRole("textbox", {
		name: "Name",
	})) as HTMLInputElement;
	expect(name.value).toBe(ownAgent.name);
	expect(
		screen.getByRole("combobox", { name: "Category" }).textContent
	).toContain(seedCategoryName(ownAgent));
	expect(pressedTagNames().sort()).toEqual(seedTagNames(ownAgent).sort());
	expect((field("Agent description") as HTMLTextAreaElement).value).toBe(
		ownAgent.description
	);
	expect((field("Author description") as HTMLTextAreaElement).value).toBe(
		ownAgent.authorDescription
	);
	expect((field("Endpoint URL") as HTMLInputElement).value).toBe(
		ownAgent.endpoint
	);
	expect((field("Payout wallet address") as HTMLInputElement).value).toBe(
		ownAgent.payoutAddress
	);
	expect(
		screen
			.getByRole("switch", { name: "Free to use" })
			.getAttribute("aria-checked")
	).toBe(String(ownAgent.isFree));
});

it("hides the cached endpoint when a later edit request is unauthorized", async () => {
	const sessionExpired = vi.fn(() => false);
	interceptFetch((input, init, mswFetch) => {
		if (
			sessionExpired() &&
			typeof input === "string" &&
			new URL(input).pathname === `${MY_AGENT_PATH}${ownAgent.id}`
		) {
			return Promise.resolve(
				Response.json(
					{ code: "unauthorized", message: "Session expired" },
					{ status: 401 }
				)
			);
		}
		return mswFetch(input, init);
	});
	const queryClient = renderWithAuth(<EditAgentPage agentId={ownAgent.id} />);
	const endpoint = await screen.findByRole("textbox", { name: "Endpoint URL" });
	expect(endpoint).toHaveProperty("value", ownAgent.endpoint);

	sessionExpired.mockReturnValue(true);
	await act(async () => {
		await queryClient.invalidateQueries({
			queryKey: getGetMyAgentQueryKey(ownAgent.id),
		});
	});

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Your session has expired. Please log in again."
	);
	expect(screen.queryByRole("textbox", { name: "Endpoint URL" })).toBeNull();
	expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
});

it("saves with PATCH, refreshes the details and opens them", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	const queryClient = renderWithAuth(<EditAgentPage agentId={ownAgent.id} />);

	const name = await screen.findByRole("textbox", { name: "Name" });
	await user.clear(name);
	await user.type(name, "Inbox Ace Pro");
	await user.click(screen.getByRole("button", { name: "Save changes" }));

	await waitFor(() =>
		expect(router.push).toHaveBeenCalledWith(`/agents/${ownAgent.id}`)
	);
	const patch = fetchSpy.mock.calls.find(([input, init]) =>
		isUpdateRequest(input, init, ownAgent.id)
	);
	expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({
		name: "Inbox Ace Pro",
		endpoint: ownAgent.endpoint,
		categoryId: ownAgent.categoryId,
	});
	expect(success).toHaveBeenCalledWith("Changes saved");
	const detail = queryClient.getQueryData<AgentDetail>(
		getGetAgentQueryKey(ownAgent.id)
	);
	expect(detail?.name).toBe("Inbox Ace Pro");
	expect(detail).not.toHaveProperty("endpoint");
});

it("submits with Enter after fixing a field that failed on blur", async () => {
	const user = userEvent.setup();
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	renderWithAuth(<EditAgentPage agentId={ownAgent.id} />);

	const name = await screen.findByRole("textbox", { name: "Name" });
	await user.clear(name);
	await user.tab();
	await waitFor(() => expect(name.getAttribute("aria-invalid")).toBe("true"));

	await user.click(name);
	await user.type(name, "Inbox Ace Pro");
	await user.keyboard("{Enter}");

	await waitFor(() =>
		expect(router.push).toHaveBeenCalledWith(`/agents/${ownAgent.id}`)
	);
	expect(
		fetchSpy.mock.calls.filter(([input, init]) =>
			isUpdateRequest(input, init, ownAgent.id)
		)
	).toHaveLength(1);
});

it("shows a permission message without the form or the endpoint for other authors", async () => {
	renderWithAuth(<EditAgentPage agentId={otherAgent.id} />);

	expect(
		await screen.findByRole("heading", {
			level: 1,
			name: "You don't have permission to edit this agent",
		})
	).toBeTruthy();
	expect(screen.queryByRole("textbox")).toBeNull();
	expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
	expect(document.body.textContent).not.toContain(otherAgent.endpoint);
	expect(
		screen.getByRole("link", { name: "View agent" }).getAttribute("href")
	).toBe(`/agents/${otherAgent.id}`);
});

it("shows 404 when the agent does not exist", async () => {
	renderWithAuth(<EditAgentPage agentId={UNKNOWN_AGENT_ID} />);

	expect(
		await screen.findByRole("heading", { level: 1, name: "Page not found" })
	).toBeTruthy();
	expect(screen.queryByRole("textbox")).toBeNull();
});

it("removes tags that no longer belong to the category and asks to review them", async () => {
	const [keptTag] = ownAgent.tagIds;
	interceptFetch(async (input, init, mswFetch) => {
		const response = await mswFetch(input, init);
		if (
			typeof input === "string" &&
			new URL(input).pathname === `${MY_AGENT_PATH}${ownAgent.id}`
		) {
			const agent = await response.json();
			return Response.json({
				...agent,
				tags: [
					...agent.tags.filter(({ id }: { id: string }) => id === keptTag),
					{
						id: "retired-tag",
						name: "Retired",
						categoryId: ownAgent.categoryId,
					},
				],
			});
		}
		return response;
	});
	renderWithAuth(<EditAgentPage agentId={ownAgent.id} />);

	expect(
		await screen.findByText(
			"Some tags are no longer available in this category and were removed. Please review your tags."
		)
	).toBeTruthy();
	expect(pressedTagNames()).toHaveLength(1);
	expect(screen.queryByRole("button", { name: "Retired" })).toBeNull();
});
