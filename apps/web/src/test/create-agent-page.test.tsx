import type { AgentDetail } from "@market-agent-web/api-client";
import { getGetMyAgentQueryKey } from "@market-agent-web/api-client";
import {
	createMockAccessToken,
	MOCK_USER,
} from "@market-agent-web/api-client/mocks/auth";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { CreateAgentPage } from "@/components/agent/create-agent-page";
import { ApiAuthBridge } from "@/components/auth/api-auth-bridge";
import type { AuthState } from "@/lib/auth/auth-context";
import { AuthContext } from "@/lib/auth/auth-context";

import {
	interceptFetch,
	signInMockUser,
	signOutMockUser,
} from "./agent-detail-harness";
import {
	field,
	fillAgentForm,
	renderWithAuth,
	VALID_INPUT,
} from "./agent-form-harness";

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

const CREATE_PATH = "/api/v1/agents";
const BAD_REQUEST_STATUS = 400;
const SERVER_ERROR_STATUS = 500;
const AGENT_DETAIL_PATH = /^\/agents\/[0-9a-f-]{36}$/u;

const isCreateRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined
): boolean =>
	typeof input === "string" &&
	new URL(input).pathname === CREATE_PATH &&
	init?.method === "POST";

beforeEach(() => {
	signInMockUser();
});

afterEach(() => {
	signOutMockUser();
	router.push.mockReset();
	vi.restoreAllMocks();
});

const submitButton = () => screen.getByRole("button", { name: "Upload agent" });

const renderCreatePage = async () => {
	const queryClient = renderWithAuth(<CreateAgentPage />);
	await screen.findByRole("heading", { level: 1, name: "Upload an Agent" });
	await screen.findByRole("combobox", { name: "Category" });
	return queryClient;
};

it("shows every field with a visible label and the defaults", async () => {
	await renderCreatePage();

	for (const name of [
		"Name",
		"Agent description",
		"Author description",
		"Endpoint URL",
		"Payout wallet address",
	]) {
		const control = field(name);
		expect(control.getAttribute("aria-required")).toBe("true");
		expect(document.querySelector(`label[for="${control.id}"]`)).toBeTruthy();
	}
	expect(
		screen
			.getByRole("combobox", { name: "Category" })
			.getAttribute("aria-required")
	).toBe("true");
	expect(screen.getByRole("group", { name: "Tags" })).toBeTruthy();
	expect(
		screen.getByText("Tags decide which tasks this agent can take")
	).toBeTruthy();
	expect(screen.getByRole("note").textContent).toContain(
		"has every tag of the task"
	);
	const description = field("Agent description") as HTMLTextAreaElement;
	const descriptionIds = description
		.getAttribute("aria-describedby")
		?.split(" ");
	const example = screen.getByText(
		"Accepts a plain-text product brief and returns one launch post and three headline options. Supports English briefs up to 1,000 words."
	);
	expect(descriptionIds).toContain(example.closest("p")?.id);
	expect(description.value).toBe("");

	expect((field("Payout wallet address") as HTMLInputElement).value).toBe(
		MOCK_USER.walletAddress
	);
	const free = screen.getByRole("switch", { name: "Free to use" });
	expect(free.getAttribute("aria-checked")).toBe("false");
	expect(screen.getByText("0 / 2000")).toBeTruthy();
	expect(screen.getByText("0 / 500")).toBeTruthy();
});

it("validates a field when it loses focus and links the error to it", async () => {
	const user = userEvent.setup();
	await renderCreatePage();
	const name = field("Name");

	await user.type(name, "A");
	expect(name.getAttribute("aria-invalid")).toBeNull();
	await user.tab();
	expect(name.getAttribute("aria-invalid")).toBe("true");
	const errorId = name.getAttribute("aria-describedby");
	expect(errorId).toBeTruthy();
	expect(document.querySelector(`[id="${errorId}"]`)?.textContent).toBe(
		"Name must be 2–50 characters."
	);
	// 未失焦的其他字段不显示错误。
	expect(field("Agent description").getAttribute("aria-invalid")).toBeNull();

	await user.type(name, "B");
	await user.tab();
	expect(name.getAttribute("aria-invalid")).toBeNull();

	const description = field("Agent description");
	await user.type(description, "Too short");
	expect(screen.getByText("9 / 2000")).toBeTruthy();
	await user.tab();
	expect(description.getAttribute("aria-invalid")).toBe("true");
	expect(description.getAttribute("aria-describedby")).toContain(
		"description-count"
	);
});

it("shows every error and focuses the first invalid field when submitting an empty form", async () => {
	const user = userEvent.setup();
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	await renderCreatePage();

	await user.click(submitButton());

	const name = field("Name");
	await waitFor(() => expect(document.activeElement).toBe(name));
	expect(name.getAttribute("aria-invalid")).toBe("true");
	expect(screen.getByText("Name is required.")).toBeTruthy();
	expect(screen.getByText("Select a category.")).toBeTruthy();
	expect(screen.getByText("Agent description is required.")).toBeTruthy();
	expect(
		screen.getByText("Enter a valid URL that starts with https://.")
	).toBeTruthy();
	expect(
		fetchSpy.mock.calls.some(([input, init]) => isCreateRequest(input, init))
	).toBe(false);

	// 提交过一次后，输入变化即重新校验。
	await user.type(name, "Valid name");
	expect(name.getAttribute("aria-invalid")).toBeNull();
});

it("uploads the agent, then shows a toast and opens its details", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	await renderCreatePage();

	await fillAgentForm(user, { ...VALID_INPUT, name: `  ${VALID_INPUT.name} ` });
	await user.click(screen.getByRole("switch", { name: "Free to use" }));
	await user.click(submitButton());

	await waitFor(() => expect(router.push).toHaveBeenCalledOnce());
	const createCall = fetchSpy.mock.calls.find(([input, init]) =>
		isCreateRequest(input, init)
	);
	const body = JSON.parse(String(createCall?.[1]?.body));
	expect(body).toMatchObject({
		name: VALID_INPUT.name,
		description: VALID_INPUT.description,
		endpoint: VALID_INPUT.endpoint,
		payoutAddress: MOCK_USER.walletAddress,
		isFree: true,
	});
	expect(body.tagIds).toHaveLength(2);
	expect(success).toHaveBeenCalledWith("Agent uploaded and listed");

	const [href] = router.push.mock.calls[0] ?? [];
	expect(href).toMatch(AGENT_DETAIL_PATH);

	// 新 Agent 已上架：市场列表能搜到它。
	const response = await fetch(
		`http://localhost:8080/api/v1/agents?keyword=${encodeURIComponent(VALID_INPUT.name)}`
	);
	const page: { items: AgentDetail[] } = await response.json();
	expect(page.items.map(({ name }) => name)).toEqual([VALID_INPUT.name]);
	expect(href).toBe(`/agents/${page.items[0]?.id}`);
});

it("shows backend field errors next to the fields", async () => {
	const user = userEvent.setup();
	const showError = vi.spyOn(toast, "error");
	interceptFetch((input, init, mswFetch) => {
		if (isCreateRequest(input, init)) {
			return Promise.resolve(
				Response.json(
					{
						code: "validation_failed",
						message: "Invalid input",
						fieldErrors: [
							{ field: "endpoint", message: "Endpoint is not reachable." },
							{ field: "unknownField", message: "Something else is wrong." },
						],
					},
					{ status: BAD_REQUEST_STATUS }
				)
			);
		}
		return mswFetch(input, init);
	});
	await renderCreatePage();

	await fillAgentForm(user, VALID_INPUT);
	await user.click(submitButton());

	const endpoint = field("Endpoint URL");
	await waitFor(() =>
		expect(endpoint.getAttribute("aria-invalid")).toBe("true")
	);
	expect(document.activeElement).toBe(endpoint);
	expect(screen.getByText("Endpoint is not reachable.")).toBeTruthy();
	expect(showError).toHaveBeenCalledWith("Something else is wrong.");
	expect(router.push).not.toHaveBeenCalled();

	// 改动这个字段后，后端错误清除。
	await user.type(endpoint, "/v2");
	expect(endpoint.getAttribute("aria-invalid")).toBeNull();
});

it("shows a backend error for the Free to use switch", async () => {
	const user = userEvent.setup();
	interceptFetch((input, init, mswFetch) => {
		if (isCreateRequest(input, init)) {
			return Promise.resolve(
				Response.json(
					{
						code: "validation_failed",
						message: "Invalid input",
						fieldErrors: [
							{ field: "isFree", message: "Free agents are not allowed." },
						],
					},
					{ status: BAD_REQUEST_STATUS }
				)
			);
		}
		return mswFetch(input, init);
	});
	await renderCreatePage();

	await fillAgentForm(user, VALID_INPUT);
	await user.click(submitButton());

	const freeSwitch = screen.getByRole("switch", { name: "Free to use" });
	await waitFor(() =>
		expect(freeSwitch.getAttribute("aria-invalid")).toBe("true")
	);
	const error = screen.getByText("Free agents are not allowed.");
	expect(freeSwitch.getAttribute("aria-describedby")).toContain(error.id);
	expect(document.activeElement).toBe(freeSwitch);
});

it("keeps the input and shows a toast when the server fails", async () => {
	const user = userEvent.setup();
	const showError = vi.spyOn(toast, "error");
	interceptFetch((input, init, mswFetch) => {
		if (isCreateRequest(input, init)) {
			return Promise.resolve(
				Response.json(
					{ code: "server_error", message: "Service unavailable" },
					{ status: SERVER_ERROR_STATUS }
				)
			);
		}
		return mswFetch(input, init);
	});
	await renderCreatePage();

	await fillAgentForm(user, VALID_INPUT);
	await user.click(submitButton());

	await waitFor(() =>
		expect(showError).toHaveBeenCalledWith("Service unavailable")
	);
	expect((field("Name") as HTMLInputElement).value).toBe(VALID_INPUT.name);
	expect((field("Endpoint URL") as HTMLInputElement).value).toBe(
		VALID_INPUT.endpoint
	);
	const tags = within(screen.getByRole("group", { name: "Tags" }));
	expect(
		tags.getByRole("button", { name: "SEO" }).getAttribute("aria-pressed")
	).toBe("true");
	expect((submitButton() as HTMLButtonElement).disabled).toBe(false);
	expect(router.push).not.toHaveBeenCalled();
});

it("disables the submit button while the upload is in progress", async () => {
	const user = userEvent.setup();
	let release: () => void = () => undefined;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	let createRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (isCreateRequest(input, init)) {
			createRequests += 1;
			await gate;
		}
		return mswFetch(input, init);
	});
	await renderCreatePage();

	await fillAgentForm(user, VALID_INPUT);
	await user.click(submitButton());

	const saving = await screen.findByRole("button", { name: "Saving…" });
	expect((saving as HTMLButtonElement).disabled).toBe(true);
	expect(saving.getAttribute("aria-busy")).toBe("true");
	await user.click(saving);
	release();

	await waitFor(() => expect(router.push).toHaveBeenCalledOnce());
	expect(createRequests).toBe(1);
});

const LATE_WALLET = "0x1234567890abcdef1234567890abcdef12345678";

const authWithWallet = (walletAddress: string | null): AuthState => ({
	authenticated: true,
	getAccessToken: async () => null,
	login: () => undefined,
	logout: async () => undefined,
	ready: true,
	user: { email: null, id: MOCK_USER.id, walletAddress },
});

/** 钱包地址晚于表单到达（Privy 嵌入式钱包）时，用可控的登录状态模拟。 */
const renderWithWallet = (walletAddress: string | null) => {
	const queryClient = new QueryClient();
	const view = (address: string | null) => (
		<QueryClientProvider client={queryClient}>
			<AuthContext value={authWithWallet(address)}>
				<CreateAgentPage />
			</AuthContext>
		</QueryClientProvider>
	);
	const { rerender } = render(view(walletAddress));
	return (address: string | null) => rerender(view(address));
};

it("fills the wallet address when it arrives after the form opens", async () => {
	const updateWallet = renderWithWallet(null);
	await screen.findByRole("combobox", { name: "Category" });
	const payout = field("Payout wallet address") as HTMLInputElement;
	expect(payout.value).toBe("");

	updateWallet(LATE_WALLET);
	await waitFor(() => expect(payout.value).toBe(LATE_WALLET));
});

it("does not overwrite an address typed before the wallet arrives", async () => {
	const user = userEvent.setup();
	const updateWallet = renderWithWallet(null);
	await screen.findByRole("combobox", { name: "Category" });
	const payout = field("Payout wallet address") as HTMLInputElement;
	await user.type(payout, MOCK_USER.walletAddress);

	updateWallet(LATE_WALLET);
	await waitFor(() => expect(payout.value).toBe(MOCK_USER.walletAddress));
	expect(payout.value).toBe(MOCK_USER.walletAddress);
});

const OTHER_ACCOUNT_ID = "did:privy:another-account";

it("ignores an upload that finishes after switching accounts", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	let release: () => void = () => undefined;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	let createdId: string | undefined;
	interceptFetch(async (input, init, mswFetch) => {
		if (!isCreateRequest(input, init)) {
			return mswFetch(input, init);
		}
		await gate;
		const response = await mswFetch(input, init);
		createdId = ((await response.clone().json()) as AgentDetail).id;
		return response;
	});
	const queryClient = new QueryClient();
	// 按应用里的方式挂上 ApiAuthBridge：由它记录当前账号，请求返回时据此判断是否换了账号。
	const view = (accountId: string) => (
		<QueryClientProvider client={queryClient}>
			<AuthContext
				value={{
					...authWithWallet(MOCK_USER.walletAddress),
					getAccessToken: async () => createMockAccessToken(MOCK_USER.id),
					user: { email: null, id: accountId, walletAddress: null },
				}}
			>
				<ApiAuthBridge />
				<CreateAgentPage />
			</AuthContext>
		</QueryClientProvider>
	);
	const { rerender } = render(view(MOCK_USER.id));
	await screen.findByRole("combobox", { name: "Category" });
	await user.type(field("Payout wallet address"), MOCK_USER.walletAddress);

	await fillAgentForm(user, VALID_INPUT);
	await user.click(submitButton());
	await screen.findByRole("button", { name: "Saving…" });
	rerender(view(OTHER_ACCOUNT_ID));
	release();

	await waitFor(() => expect(createdId).toBeDefined());
	await waitFor(() =>
		expect((submitButton() as HTMLButtonElement).disabled).toBe(false)
	);
	expect(
		queryClient.getQueryData(getGetMyAgentQueryKey(createdId ?? ""))
	).toBeUndefined();
	expect(router.push).not.toHaveBeenCalled();
	expect(success).not.toHaveBeenCalled();
});
