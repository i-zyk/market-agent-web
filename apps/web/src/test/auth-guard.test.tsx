import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { AuthGuard } from "@/components/auth/auth-guard";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { AuthContext } from "@/lib/auth/auth-context";
import { MockAuthProvider } from "@/lib/auth/mock-auth-provider";
import { pendingAuth } from "@/lib/auth/unconfigured-auth-provider";

afterEach(() => localStorage.removeItem("market-agent-web:mock-auth:v1"));

it("renders a loading state until authentication is ready", () => {
	render(
		<AuthContext value={pendingAuth}>
			<AuthGuard>Protected content</AuthGuard>
		</AuthContext>
	);
	expect(screen.getByText("Checking login status…")).toBeTruthy();
	expect(screen.queryByText("Protected content")).toBeNull();
});

it("opens the same protected view after login", async () => {
	const user = userEvent.setup();
	render(
		<MockAuthProvider>
			<AuthGuard>Protected content</AuthGuard>
		</MockAuthProvider>
	);
	expect(screen.getByText("Please log in to continue.")).toBeTruthy();
	expect(screen.queryByText("Protected content")).toBeNull();
	await user.click(screen.getByRole("button", { name: "Log in" }));
	await user.click(
		await screen.findByRole("button", { name: "Continue as test user" })
	);
	expect(await screen.findByText("Protected content")).toBeTruthy();
});

it("resumes only the newest protected action and drops cancelled actions", async () => {
	const user = userEvent.setup();
	const { result } = renderHook(useRequireAuth, { wrapper: MockAuthProvider });
	const cancelled = vi.fn();
	act(() => result.current(cancelled));
	await user.click(await screen.findByRole("button", { name: "Cancel" }));
	const earlier = vi.fn();
	const latest = vi.fn();
	act(() => {
		result.current(earlier);
		result.current(latest);
	});
	await user.click(
		await screen.findByRole("button", { name: "Continue as test user" })
	);
	expect(cancelled).not.toHaveBeenCalled();
	expect(earlier).not.toHaveBeenCalled();
	expect(latest).toHaveBeenCalledOnce();
	const signedInAction = vi.fn();
	act(() => result.current(signedInAction));
	expect(signedInAction).toHaveBeenCalledOnce();
});
