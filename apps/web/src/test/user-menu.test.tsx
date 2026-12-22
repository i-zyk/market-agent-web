import { MOCK_USER } from "@market-agent-web/api-client/mocks/auth";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { UserMenu } from "@/components/auth/user-menu";
import { AuthContext } from "@/lib/auth/auth-context";
import { pendingAuth } from "@/lib/auth/unconfigured-auth-provider";

afterEach(() => vi.restoreAllMocks());

it("shows the short wallet address, copies the full address and logs out", async () => {
	const user = userEvent.setup();
	const logout = vi.fn(async () => undefined);
	const writeText = vi.spyOn(navigator.clipboard, "writeText");
	const copied = vi.spyOn(toast, "success");
	render(
		<AuthContext
			value={{
				...pendingAuth,
				authenticated: true,
				logout,
				ready: true,
				user: MOCK_USER,
			}}
		>
			<UserMenu />
		</AuthContext>
	);
	const account = screen.getByRole("button", { name: "0x7e57…0001" });
	await user.click(account);
	await user.click(
		await screen.findByRole("menuitem", { name: "Copy address" })
	);
	expect(writeText).toHaveBeenCalledWith(MOCK_USER.walletAddress);
	expect(copied).toHaveBeenCalledWith("Address copied");
	await user.click(account);
	await user.click(await screen.findByRole("menuitem", { name: "Log out" }));
	expect(logout).toHaveBeenCalledOnce();
});
