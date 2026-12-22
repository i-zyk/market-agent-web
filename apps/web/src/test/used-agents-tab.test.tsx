import type { AgentDetail } from "@market-agent-web/api-client";
import { getGetAgentQueryKey } from "@market-agent-web/api-client";
import { MOCK_USER } from "@market-agent-web/api-client/mocks/auth";
import { updateStore } from "@market-agent-web/api-client/mocks/store";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { UsedAgentsTab } from "@/components/me/used-agents-tab";

import {
	findSeedAgent,
	interceptFetch,
	signInMockUser,
	signOutMockUser,
} from "./agent-detail-harness";
import {
	describeRequest,
	findListItem,
	renderWithSession,
	serverError,
} from "./user-center-harness";

const bilingualBridge = findSeedAgent("Bilingual Bridge");
const chartStudio = findSeedAgent("Chart Studio");
const legacyBot = findSeedAgent("Legacy Report Bot");

afterEach(() => {
	signOutMockUser();
	vi.restoreAllMocks();
});

const renderTab = () => {
	signInMockUser();
	return renderWithSession(<UsedAgentsTab />);
};

const usedList = () => screen.getByRole("list", { name: "Agents in use" });

const cardNames = () =>
	within(usedList())
		.getAllByRole("heading")
		.map((heading) => heading.textContent);

it("lists the agents I added as cards that link to their details", async () => {
	renderTab();

	expect(screen.getByRole("status").textContent).toBe(
		"Loading your agents in use…"
	);
	const item = within(await findListItem(chartStudio.name));
	// 按添加时间从新到旧。
	expect(cardNames()).toEqual([chartStudio.name, bilingualBridge.name]);
	expect(
		item.getByRole("link", { name: chartStudio.name }).getAttribute("href")
	).toBe(`/agents/${chartStudio.id}`);
	expect(
		item.getByRole("button", { name: `Remove ${chartStudio.name}` })
	).toBeTruthy();
	expect(item.queryByText("Unlisted")).toBeNull();
});

it("marks agents that were unlisted after I added them", async () => {
	updateStore((database) => {
		database.usedAgents.push({
			userId: MOCK_USER.id,
			agentId: legacyBot.id,
			addedAt: "2026-12-10T08:00:00.000Z",
		});
	});
	renderTab();

	const item = within(await findListItem(legacyBot.name));
	expect(item.getByText("Unlisted")).toBeTruthy();
	expect(
		item.getByRole("button", { name: `Remove ${legacyBot.name}` })
	).toBeTruthy();
});

it("removes an agent without confirming, shows a toast, and resets the detail's usedByMe", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const queryClient = renderTab();
	const detailKey = getGetAgentQueryKey(chartStudio.id);
	queryClient.setQueryData<Partial<AgentDetail>>(detailKey, {
		id: chartStudio.id,
		usedByMe: true,
	});
	const item = within(await findListItem(chartStudio.name));

	await user.click(
		item.getByRole("button", { name: `Remove ${chartStudio.name}` })
	);

	await waitFor(() => expect(cardNames()).toEqual([bilingualBridge.name]));
	expect(screen.queryByRole("alertdialog")).toBeNull();
	expect(success).toHaveBeenCalledWith(
		`${chartStudio.name} removed from your agents in use`
	);
	expect(
		queryClient.getQueryData<Partial<AgentDetail>>(detailKey)?.usedByMe
	).toBe(false);
});

it("shows an empty state with a link to the market after removing the last agent", async () => {
	const user = userEvent.setup();
	renderTab();

	const removeAgent = async (name: string) => {
		const item = within(await findListItem(name));
		await user.click(item.getByRole("button", { name: `Remove ${name}` }));
		await waitFor(() =>
			expect(screen.queryByRole("heading", { name })).toBeNull()
		);
	};
	// 依次移除：第二个要等第一个从列表里消失后再点。
	await removeAgent(chartStudio.name);
	await removeAgent(bilingualBridge.name);

	expect(
		await screen.findByText("You haven't added any free agents yet.")
	).toBeTruthy();
	expect(
		screen
			.getByRole("link", { name: "Browse the Agent Market" })
			.getAttribute("href")
	).toBe("/agents");
});

it("keeps the agent and shows a toast when removing fails", async () => {
	const user = userEvent.setup();
	const showError = vi.spyOn(toast, "error");
	interceptFetch((input, init, mswFetch) => {
		const request = describeRequest(input, init);
		return request?.method === "DELETE"
			? Promise.resolve(serverError())
			: mswFetch(input, init);
	});
	renderTab();
	const item = within(await findListItem(chartStudio.name));

	await user.click(
		item.getByRole("button", { name: `Remove ${chartStudio.name}` })
	);

	await waitFor(() =>
		expect(showError).toHaveBeenCalledWith("Something went wrong.")
	);
	expect(cardNames()).toEqual([chartStudio.name, bilingualBridge.name]);
});

it("shows an error with Retry when the list cannot be loaded", async () => {
	interceptFetch((input, init, mswFetch) =>
		describeRequest(input, init)?.path === "/api/v1/me/used-agents"
			? Promise.resolve(serverError())
			: mswFetch(input, init)
	);
	renderTab();

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Could not load your agents in use."
	);
	expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
});
