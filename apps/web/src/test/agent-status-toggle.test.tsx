import {
	getGetMyAgentQueryKey,
	getListMyAgentsQueryKey,
	listAgents,
	useListAgents,
} from "@market-agent-web/api-client";
import { MOCK_USER } from "@market-agent-web/api-client/mocks/auth";
import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { AuthGuard } from "@/components/auth/auth-guard";
import { MyAgentsTab } from "@/components/me/my-agents-tab";
import { messages } from "@/messages/en";

import {
	findSeedAgent,
	interceptFetch,
	LOG_OUT_LABEL,
	signInMockUser,
	signOutMockUser,
	spyOnFetch,
	TestLogoutButton,
} from "./agent-detail-harness";
import {
	describeRequest,
	findListItem,
	jsonResponse,
	renderWithSession,
	serverError,
} from "./user-center-harness";

const seed = createSeedDatabase();
const myAgents = seed.agents.filter(({ ownerId }) => ownerId === MOCK_USER.id);
const listedAgent = findSeedAgent("Inbox Ace");
const unlistedAgent = findSeedAgent("Headline Hero");
const statusPath = (agentId: string) => `/api/v1/agents/${agentId}/status`;
const MARKET_PATH = "/api/v1/agents";
const SHOW_MARKET_LABEL = "Show market";
const SETTLE_MS = 50;

/** 市场列表里按名称搜索刚下架的 Agent，显示搜到的名称。 */
const MarketProbe = () => {
	const { data } = useListAgents({ keyword: listedAgent.name });
	if (!data) {
		return <p>Market loading</p>;
	}
	const names = data.items.map(({ name }) => name).join(", ");
	return <p>{`Market: ${names || "none"}`}</p>;
};

/** 点击后才挂载市场列表：模拟下架请求进行中打开一个还没有缓存的市场页面。 */
const ShowMarketButton = () => {
	const [shown, setShown] = useState<boolean>(false);
	const show = () => {
		setShown(true);
	};
	if (shown) {
		return <MarketProbe />;
	}
	return (
		<button onClick={show} type="button">
			{SHOW_MARKET_LABEL}
		</button>
	);
};

afterEach(() => {
	signOutMockUser();
	vi.restoreAllMocks();
});

const renderTab = () => {
	signInMockUser();
	renderWithSession(<MyAgentsTab />);
};

const statusRequests = (
	fetchSpy: ReturnType<typeof spyOnFetch>,
	agentId: string
): number =>
	fetchSpy.mock.calls.filter(([input, init]) => {
		const request = describeRequest(input, init);
		return request?.path === statusPath(agentId) && request.method === "PATCH";
	}).length;

const isInMarket = async (name: string): Promise<boolean> => {
	const page = await listAgents({ keyword: name });
	return page.items.some((agent) => agent.name === name);
};

it("lists all my agents, including unlisted ones, with Edit and status actions", async () => {
	renderTab();

	expect(screen.getByRole("status").textContent).toBe("Loading your agents…");
	const listed = within(await findListItem(listedAgent.name));
	const names = within(screen.getByRole("list", { name: "Your agents" }))
		.getAllByRole("heading")
		.map((heading) => heading.textContent);
	expect(names.toSorted()).toEqual(myAgents.map(({ name }) => name).toSorted());

	expect(listed.getByText("Listed")).toBeTruthy();
	expect(
		listed
			.getByRole("link", { name: `Edit ${listedAgent.name}` })
			.getAttribute("href")
	).toBe(`/agents/${listedAgent.id}/edit`);
	expect(
		listed.getByRole("link", { name: listedAgent.name }).getAttribute("href")
	).toBe(`/agents/${listedAgent.id}`);
	expect(
		listed.getByRole("button", { name: `Unlist ${listedAgent.name}` })
	).toBeTruthy();

	const unlisted = within(await findListItem(unlistedAgent.name));
	expect(unlisted.getByText("Unlisted")).toBeTruthy();
	expect(
		unlisted.getByRole("button", { name: `Relist ${unlistedAgent.name}` })
	).toBeTruthy();
});

it("asks before unlisting, and Cancel sends no request", async () => {
	const user = userEvent.setup();
	const fetchSpy = spyOnFetch();
	renderTab();
	const row = within(await findListItem(listedAgent.name));
	const unlist = row.getByRole("button", {
		name: `Unlist ${listedAgent.name}`,
	});

	await user.click(unlist);

	const dialog = await screen.findByRole("alertdialog", {
		name: `Unlist ${listedAgent.name}?`,
	});
	expect(dialog.textContent).toContain(
		"Tasks it has already been matched to are not affected."
	);
	expect(dialog.textContent).toContain("no longer appear in the Agent Market");
	await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

	await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
	expect(statusRequests(fetchSpy, listedAgent.id)).toBe(0);
	expect(row.getByText("Listed")).toBeTruthy();
	await waitFor(() => expect(document.activeElement).toBe(unlist));
});

it("unlists after confirming, removes the agent from the market, and relists directly", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const fetchSpy = spyOnFetch();
	renderTab();
	const row = within(await findListItem(listedAgent.name));
	expect(await isInMarket(listedAgent.name)).toBe(true);

	await user.click(
		row.getByRole("button", { name: `Unlist ${listedAgent.name}` })
	);
	const dialog = await screen.findByRole("alertdialog");
	await user.click(within(dialog).getByRole("button", { name: "Unlist" }));

	expect(await row.findByText("Unlisted")).toBeTruthy();
	await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
	const relist = row.getByRole("button", {
		name: `Relist ${listedAgent.name}`,
	});
	// 同一个按钮原地变成 Relist，对话框关闭后焦点回到它。
	await waitFor(() => expect(document.activeElement).toBe(relist));
	expect(success).toHaveBeenCalledWith(`${listedAgent.name} is unlisted`);
	expect(statusRequests(fetchSpy, listedAgent.id)).toBe(1);
	expect(await isInMarket(listedAgent.name)).toBe(false);

	await user.click(relist);

	expect(await row.findByText("Listed")).toBeTruthy();
	expect(screen.queryByRole("alertdialog")).toBeNull();
	expect(success).toHaveBeenCalledWith(`${listedAgent.name} is listed again`);
	expect(statusRequests(fetchSpy, listedAgent.id)).toBe(2);
	expect(await isInMarket(listedAgent.name)).toBe(true);
});

it("keeps the status and shows a toast when the update fails", async () => {
	const user = userEvent.setup();
	const showError = vi.spyOn(toast, "error");
	interceptFetch((input, init, mswFetch) =>
		describeRequest(input, init)?.path === statusPath(unlistedAgent.id)
			? Promise.resolve(serverError())
			: mswFetch(input, init)
	);
	renderTab();
	const row = within(await findListItem(unlistedAgent.name));

	await user.click(
		row.getByRole("button", { name: `Relist ${unlistedAgent.name}` })
	);

	await waitFor(() =>
		expect(showError).toHaveBeenCalledWith("Something went wrong.")
	);
	expect(row.getByText("Unlisted")).toBeTruthy();
	expect(
		row.getByRole("button", { name: `Relist ${unlistedAgent.name}` })
	).toBeTruthy();
});

it("ignores clicks while the status request is in flight", async () => {
	const user = userEvent.setup();
	const { promise, resolve } = Promise.withResolvers<void>();
	const fetchSpy = interceptFetch(async (input, init, mswFetch) => {
		if (describeRequest(input, init)?.path === statusPath(unlistedAgent.id)) {
			await promise;
		}
		return mswFetch(input, init);
	});
	renderTab();
	const row = within(await findListItem(unlistedAgent.name));
	const relist = row.getByRole("button", {
		name: `Relist ${unlistedAgent.name}`,
	});

	await user.click(relist);
	await waitFor(() =>
		expect(relist.getAttribute("aria-disabled")).toBe("true")
	);
	await user.click(relist);
	resolve();

	expect(await row.findByText("Listed")).toBeTruthy();
	expect(statusRequests(fetchSpy, unlistedAgent.id)).toBe(1);
});

it("shows an empty state with an upload link when I have no agents", async () => {
	interceptFetch((input, init, mswFetch) =>
		describeRequest(input, init)?.path === "/api/v1/me/agents"
			? Promise.resolve(
					jsonResponse({ items: [], total: 0, page: 1, pageSize: 20 })
				)
			: mswFetch(input, init)
	);
	renderTab();

	expect(
		await screen.findByText("You haven't uploaded any agents yet.")
	).toBeTruthy();
	expect(
		screen.getByRole("link", { name: "Upload an Agent" }).getAttribute("href")
	).toBe("/agents/new");
});

it("drops the result when I log out while the status request is in flight", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const showError = vi.spyOn(toast, "error");
	const { promise: gate, resolve: release } = Promise.withResolvers<void>();
	const { promise: responded, resolve: markResponded } =
		Promise.withResolvers<void>();
	interceptFetch(async (input, init, mswFetch) => {
		if (describeRequest(input, init)?.path !== statusPath(unlistedAgent.id)) {
			return mswFetch(input, init);
		}
		await gate;
		const response = await mswFetch(input, init);
		markResponded();
		return response;
	});
	signInMockUser();
	const queryClient = renderWithSession(
		<>
			<TestLogoutButton />
			<AuthGuard>
				<MyAgentsTab />
			</AuthGuard>
		</>
	);
	const row = within(await findListItem(unlistedAgent.name));

	await user.click(
		row.getByRole("button", { name: `Relist ${unlistedAgent.name}` })
	);
	await user.click(screen.getByRole("button", { name: LOG_OUT_LABEL }));
	// 登出后 AuthGuard 换成登录提示，发起请求的 Agent 行已卸载。
	expect(
		await screen.findByRole("heading", { name: messages.auth.loginRequired })
	).toBeTruthy();
	release();
	await responded;
	await new Promise((resolve) => {
		setTimeout(resolve, SETTLE_MS);
	});

	expect(success).not.toHaveBeenCalled();
	expect(showError).not.toHaveBeenCalled();
	expect(
		queryClient.getQueryData(getGetMyAgentQueryKey(unlistedAgent.id))
	).toBeUndefined();
	for (const [, page] of queryClient.getQueriesData({
		queryKey: getListMyAgentsQueryKey(),
	})) {
		expect(page).toBeUndefined();
	}
});

it("refreshes a market list opened while the unlist request was in flight", async () => {
	const user = userEvent.setup();
	const { promise: statusGate, resolve: releaseStatus } =
		Promise.withResolvers<void>();
	const { promise: marketGate, resolve: releaseMarket } =
		Promise.withResolvers<void>();
	const { promise: marketRequested, resolve: markMarketRequested } =
		Promise.withResolvers<void>();
	let marketRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		const path = describeRequest(input, init)?.path;
		if (path === statusPath(listedAgent.id)) {
			await statusGate;
			return mswFetch(input, init);
		}
		if (path === MARKET_PATH) {
			marketRequests += 1;
			if (marketRequests === 1) {
				// 第一次市场请求在下架之前读到旧数据，之后才返回。
				const response = await mswFetch(input, init);
				markMarketRequested();
				await marketGate;
				return response;
			}
		}
		return mswFetch(input, init);
	});
	signInMockUser();
	renderWithSession(
		<>
			<ShowMarketButton />
			<MyAgentsTab />
		</>
	);
	const row = within(await findListItem(listedAgent.name));

	await user.click(
		row.getByRole("button", { name: `Unlist ${listedAgent.name}` })
	);
	const dialog = await screen.findByRole("alertdialog");
	await user.click(within(dialog).getByRole("button", { name: "Unlist" }));
	// 确认对话框是模态的，页面其余部分对辅助技术隐藏，这里直接触发点击。
	fireEvent.click(
		screen.getByRole("button", { hidden: true, name: SHOW_MARKET_LABEL })
	);
	await marketRequested;
	releaseStatus();

	expect(await row.findByText("Unlisted")).toBeTruthy();
	// 不复用下架前发出的市场请求，重新获取后看不到已下架的 Agent。
	expect(await screen.findByText("Market: none")).toBeTruthy();
	releaseMarket();
	await new Promise((resolve) => {
		setTimeout(resolve, SETTLE_MS);
	});
	expect(screen.getByText("Market: none")).toBeTruthy();
	expect(marketRequests).toBe(2);
});

it("wraps a long agent name in the unlist dialog", async () => {
	const user = userEvent.setup();
	renderTab();
	const row = within(await findListItem(listedAgent.name));

	await user.click(
		row.getByRole("button", { name: `Unlist ${listedAgent.name}` })
	);

	const title = await screen.findByRole("heading", {
		name: `Unlist ${listedAgent.name}?`,
	});
	expect(title.className).toContain("wrap-anywhere");
	expect(title.className).toContain("min-w-0");
});
