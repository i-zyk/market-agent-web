import { listUsedAgents } from "@market-agent-web/api-client";
import {
	createMockAccessToken,
	MOCK_USER,
} from "@market-agent-web/api-client/mocks/auth";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import {
	findSeedAgent,
	interceptFetch,
	isAddUsedAgentRequest,
	isAgentDetailRequest,
	LOG_OUT_LABEL,
	renderAgentDetail,
	signInMockUser,
	signOutMockUser,
	spyOnFetch,
	TestLogoutButton,
} from "./agent-detail-harness";

const ADDED_TOAST = "Added to your agents in use";
const MAX_PAGE_SIZE = 100;

afterEach(() => {
	signOutMockUser();
	vi.restoreAllMocks();
});

/** 一个可以由测试手动放行的 Promise，用来控制请求返回的时机。 */
const createGate = () => {
	const { promise, resolve } = Promise.withResolvers<void>();
	return { open: () => resolve(), opened: promise };
};

const hasAuthorization = (init: RequestInit | undefined): boolean =>
	new Headers(init?.headers).has("Authorization");

const countAddRequests = (
	fetchSpy: ReturnType<typeof spyOnFetch>,
	agentId: string
): number =>
	fetchSpy.mock.calls.filter(([input, init]) =>
		isAddUsedAgentRequest(input, init, agentId)
	).length;

const countUsedRecords = async (agentId: string): Promise<number> => {
	const page = await listUsedAgents(
		{ pageSize: MAX_PAGE_SIZE },
		{
			headers: {
				Authorization: `Bearer ${createMockAccessToken(MOCK_USER.id)}`,
			},
		}
	);
	return page.items.filter(({ id }) => id === agentId).length;
};

const expectAdded = async () => {
	const added = await screen.findByRole("button", { name: "Added" });
	expect(added).toHaveProperty("disabled", true);
	expect(screen.queryByRole("button", { name: "USE FREE" })).toBeNull();
};

it("adds a free agent for a signed-in user and shows a disabled Added button", async () => {
	signInMockUser();
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const fetchSpy = spyOnFetch();
	const agent = findSeedAgent("Catalog Scribe");
	renderAgentDetail(agent.id);

	await user.click(await screen.findByRole("button", { name: "USE FREE" }));

	await expectAdded();
	expect(success).toHaveBeenCalledWith(ADDED_TOAST);
	expect(countAddRequests(fetchSpy, agent.id)).toBe(1);
	expect(await countUsedRecords(agent.id)).toBe(1);
});

it("asks a guest to log in first and adds the agent after the mock login", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const fetchSpy = spyOnFetch();
	const agent = findSeedAgent("Catalog Scribe");
	renderAgentDetail(agent.id);

	await user.click(await screen.findByRole("button", { name: "USE FREE" }));
	expect(
		await screen.findByRole("dialog", { name: "Mock login" })
	).toBeTruthy();
	expect(countAddRequests(fetchSpy, agent.id)).toBe(0);
	await user.click(
		screen.getByRole("button", { name: "Continue as test user" })
	);

	await expectAdded();
	expect(success).toHaveBeenCalledWith(ADDED_TOAST);
	expect(countAddRequests(fetchSpy, agent.id)).toBe(1);
	expect(await countUsedRecords(agent.id)).toBe(1);
});

it("drops the pending add when the guest cancels the mock login", async () => {
	const user = userEvent.setup();
	const fetchSpy = spyOnFetch();
	const agent = findSeedAgent("Catalog Scribe");
	renderAgentDetail(agent.id);

	await user.click(await screen.findByRole("button", { name: "USE FREE" }));
	await user.click(await screen.findByRole("button", { name: "Cancel" }));

	await waitFor(() =>
		expect(screen.queryByRole("dialog", { name: "Mock login" })).toBeNull()
	);
	expect(screen.getByRole("button", { name: "USE FREE" })).toHaveProperty(
		"disabled",
		false
	);
	expect(countAddRequests(fetchSpy, agent.id)).toBe(0);
});

it("keeps Added when a detail refetch started by the login returns stale data", async () => {
	const user = userEvent.setup();
	const agent = findSeedAgent("Catalog Scribe");
	const staleResponse = createGate();
	let signedInDetailRequests = 0;
	let staleDelivered = false;
	interceptFetch(async (input, init, mswFetch) => {
		const isSignedInDetail =
			isAgentDetailRequest(input, init, agent.id) && hasAuthorization(init);
		if (!isSignedInDetail) {
			return await mswFetch(input, init);
		}
		signedInDetailRequests += 1;
		if (signedInDetailRequests > 1) {
			return await mswFetch(input, init);
		}
		// 登录后 ApiAuthBridge 重置查询触发的第一次详情请求：拖到 PUT 成功之后，再返回 usedByMe=false 的旧数据。
		const detail = await (await mswFetch(input, init)).json();
		await staleResponse.opened;
		staleDelivered = true;
		return Response.json({ ...detail, usedByMe: false });
	});
	renderAgentDetail(agent.id);

	await user.click(await screen.findByRole("button", { name: "USE FREE" }));
	await user.click(
		await screen.findByRole("button", { name: "Continue as test user" })
	);
	await expectAdded();
	staleResponse.open();
	await waitFor(() => expect(staleDelivered).toBe(true));

	await expectAdded();
	expect(signedInDetailRequests).toBeGreaterThanOrEqual(2);
});

it("sends a single request when USE FREE is clicked repeatedly", async () => {
	signInMockUser();
	const user = userEvent.setup();
	const agent = findSeedAgent("Catalog Scribe");
	const putResponse = createGate();
	let addRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (isAddUsedAgentRequest(input, init, agent.id)) {
			addRequests += 1;
			await putResponse.opened;
		}
		return await mswFetch(input, init);
	});
	renderAgentDetail(agent.id);

	const useFree = await screen.findByRole("button", { name: "USE FREE" });
	await user.dblClick(useFree);
	await user.click(useFree);
	expect(useFree).toHaveProperty("disabled", true);
	expect(useFree.getAttribute("aria-busy")).toBe("true");
	putResponse.open();

	await expectAdded();
	expect(addRequests).toBe(1);
	expect(await countUsedRecords(agent.id)).toBe(1);
});

it.each([
	[
		409,
		"This agent can no longer be added.",
		"This agent can no longer be added.",
	],
	[500, "Service unavailable", "Service unavailable"],
	[401, "Missing token", "Your session has expired. Please log in again."],
])(
	"restores USE FREE and shows a toast when the add fails with %i",
	async (status, serverMessage, toastMessage) => {
		signInMockUser();
		const user = userEvent.setup();
		const failure = vi.spyOn(toast, "error");
		const agent = findSeedAgent("Catalog Scribe");
		interceptFetch(async (input, init, mswFetch) => {
			if (isAddUsedAgentRequest(input, init, agent.id)) {
				return Response.json(
					{ code: "add_failed", message: serverMessage },
					{ status }
				);
			}
			return await mswFetch(input, init);
		});
		renderAgentDetail(agent.id);

		await user.click(await screen.findByRole("button", { name: "USE FREE" }));

		await waitFor(() => expect(failure).toHaveBeenCalledWith(toastMessage));
		const useFree = await screen.findByRole("button", { name: "USE FREE" });
		await waitFor(() => expect(useFree).toHaveProperty("disabled", false));
		expect(screen.queryByRole("button", { name: "Added" })).toBeNull();
		expect(await countUsedRecords(agent.id)).toBe(0);
	}
);

it("ignores an add that finishes after the user logged out", async () => {
	signInMockUser();
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const agent = findSeedAgent("Catalog Scribe");
	const putResponse = createGate();
	let guestDetailRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (
			isAgentDetailRequest(input, init, agent.id) &&
			!hasAuthorization(init)
		) {
			guestDetailRequests += 1;
		}
		if (!isAddUsedAgentRequest(input, init, agent.id)) {
			return await mswFetch(input, init);
		}
		const response = await mswFetch(input, init);
		await putResponse.opened;
		return response;
	});
	renderAgentDetail(agent.id, <TestLogoutButton />);

	await user.click(await screen.findByRole("button", { name: "USE FREE" }));
	await user.click(screen.getByRole("button", { name: LOG_OUT_LABEL }));
	// 登出后详情按访客身份重新获取；之后 PUT 才返回成功。
	await waitFor(() => expect(guestDetailRequests).toBeGreaterThan(0));
	putResponse.open();
	// PUT 结束后按钮恢复可点，访客看到的仍是 USE FREE，没有 Added 和成功 toast。
	await waitFor(() =>
		expect(screen.getByRole("button", { name: "USE FREE" })).toHaveProperty(
			"disabled",
			false
		)
	);

	expect(success).not.toHaveBeenCalled();
	expect(screen.queryByRole("button", { name: "Added" })).toBeNull();
});

it("ignores an add after leaving the detail page and logging out", async () => {
	signInMockUser();
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const agent = findSeedAgent("Catalog Scribe");
	const putResponse = createGate();
	interceptFetch(async (input, init, mswFetch) => {
		const response = await mswFetch(input, init);
		if (isAddUsedAgentRequest(input, init, agent.id)) {
			await putResponse.opened;
		}
		return response;
	});
	const { leaveDetail, queryClient } = renderAgentDetail(
		agent.id,
		<TestLogoutButton />
	);

	await user.click(await screen.findByRole("button", { name: "USE FREE" }));
	const [addMutation] = queryClient.getMutationCache().getAll();
	expect(addMutation?.state.status).toBe("pending");
	leaveDetail();
	await user.click(screen.getByRole("button", { name: LOG_OUT_LABEL }));
	putResponse.open();

	await waitFor(() => expect(addMutation?.state.status).toBe("success"));
	expect(success).not.toHaveBeenCalled();
});
