import { listMyAgents } from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import {
	MOCK_USER,
	readMockTokenSubject,
} from "@market-agent-web/api-client/mocks/auth";
import {
	QueryClient,
	QueryClientProvider,
	useQuery,
} from "@tanstack/react-query";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { ApiAuthBridge } from "@/components/auth/api-auth-bridge";
import { AppAuthProvider } from "@/lib/auth/app-auth-provider";
import { useAuth } from "@/lib/auth/auth-context";
import { MockAuthProvider } from "@/lib/auth/mock-auth-provider";

const MOCK_AUTH_KEY = "market-agent-web:mock-auth:v1";
const environment = vi.hoisted(() => ({
	NEXT_PUBLIC_API_MOCK: false,
	NEXT_PUBLIC_API_URL: "http://localhost:8080",
	NEXT_PUBLIC_PRIVY_APP_ID: undefined,
}));

vi.mock("@/env", () => ({ ENV: environment }));

const TestAuthControls = () => {
	const { login, logout } = useAuth();
	const beginLogin = () => login();
	return (
		<>
			<button onClick={beginLogin} type="button">
				Log in
			</button>
			<button onClick={logout} type="button">
				Log out
			</button>
		</>
	);
};

const readSessionThroughApi = async () => {
	try {
		await listMyAgents();
		return "Private account available";
	} catch (error) {
		if (isApiError(error) && error.status === 401) {
			return "Guest session";
		}
		throw error;
	}
};

const SessionQuery = () => {
	const { data } = useQuery({
		queryFn: readSessionThroughApi,
		queryKey: ["session-query"],
		retry: false,
	});
	return <p>{data}</p>;
};

afterEach(() => {
	environment.NEXT_PUBLIC_API_MOCK = false;
	localStorage.removeItem(MOCK_AUTH_KEY);
	vi.restoreAllMocks();
});

it("opens the mock login and preserves an authenticated user across mounts", async () => {
	environment.NEXT_PUBLIC_API_MOCK = true;
	const user = userEvent.setup();
	const onComplete = vi.fn();
	const first = renderHook(useAuth, { wrapper: AppAuthProvider });
	expect(first.result.current.authenticated).toBe(false);
	await expect(first.result.current.getAccessToken()).resolves.toBeNull();

	act(() => first.result.current.login({ onComplete }));
	expect(
		await screen.findByRole("dialog", { name: "Mock login" })
	).toBeTruthy();
	await user.click(
		screen.getByRole("button", { name: "Continue as test user" })
	);
	expect(onComplete).toHaveBeenCalledOnce();
	expect(first.result.current.user).toEqual(MOCK_USER);
	expect(
		readMockTokenSubject((await first.result.current.getAccessToken()) ?? "")
	).toBe(MOCK_USER.id);
	first.unmount();

	const second = renderHook(useAuth, { wrapper: AppAuthProvider });
	expect(second.result.current.authenticated).toBe(true);
	await act(second.result.current.logout);
	expect(second.result.current.authenticated).toBe(false);
	expect(localStorage.getItem(MOCK_AUTH_KEY)).toBeNull();
	await expect(second.result.current.getAccessToken()).resolves.toBeNull();
});

it("treats closing the mock dialog as cancellation", async () => {
	const user = userEvent.setup();
	const onComplete = vi.fn();
	const onError = vi.fn();
	const { result } = renderHook(useAuth, { wrapper: MockAuthProvider });
	act(() => result.current.login({ onComplete, onError }));
	await user.click(await screen.findByRole("button", { name: "Cancel" }));
	expect(onError).toHaveBeenCalledOnce();
	expect(onComplete).not.toHaveBeenCalled();
	expect(result.current.authenticated).toBe(false);
});

it("reports missing configuration in real mode without opening mock login", () => {
	const showError = vi.spyOn(toast, "error");
	const { result } = renderHook(useAuth, { wrapper: AppAuthProvider });
	act(() => result.current.login());
	expect(showError).toHaveBeenCalledWith("Login is not configured");
	expect(screen.queryByRole("dialog")).toBeNull();
});

it("sends the session token to the API and clears cached private data on logout", async () => {
	const user = userEvent.setup();
	const queryClient = new QueryClient();
	render(
		<MockAuthProvider>
			<QueryClientProvider client={queryClient}>
				<ApiAuthBridge />
				<TestAuthControls />
				<SessionQuery />
			</QueryClientProvider>
		</MockAuthProvider>
	);
	expect(await screen.findByText("Guest session")).toBeTruthy();
	await expect(listMyAgents()).rejects.toMatchObject({ status: 401 });
	await user.click(screen.getByRole("button", { name: "Log in" }));
	await user.click(
		await screen.findByRole("button", { name: "Continue as test user" })
	);
	expect(await screen.findByText("Private account available")).toBeTruthy();
	await expect(listMyAgents()).resolves.toMatchObject({
		total: expect.any(Number),
	});
	queryClient.setQueryData(["my-agents"], "private data");
	await user.click(screen.getByRole("button", { name: "Log out" }));
	expect(await screen.findByText("Guest session")).toBeTruthy();
	expect(queryClient.getQueryData(["my-agents"])).toBeUndefined();
	await expect(listMyAgents()).rejects.toMatchObject({ status: 401 });
});
