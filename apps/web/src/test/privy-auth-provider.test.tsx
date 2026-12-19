import { act, render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type { AuthState } from "@/lib/auth/auth-context";
import { PrivyAuthProvider } from "@/lib/auth/privy-auth-provider";

interface SdkCallbacks {
	onComplete: () => void;
	onError: (error: string) => void;
}

const sdk = vi.hoisted(() => ({
	authenticated: false,
	callbacks: null as SdkCallbacks | null,
	getAccessToken: vi.fn(),
	login: vi.fn(),
	logout: vi.fn(),
	providerConfig: vi.fn<(config: unknown) => void>(),
	ready: true,
	resolvedTheme: "light",
	user: null as {
		id: string;
		email: { address: string };
		wallet: { address: string };
	} | null,
}));

vi.mock("@privy-io/react-auth", () => ({
	PrivyProvider: ({
		children,
		config,
	}: {
		children: React.ReactNode;
		config: unknown;
	}) => {
		sdk.providerConfig(config);
		return children;
	},
	useLogin: (callbacks: SdkCallbacks) => {
		sdk.callbacks = callbacks;
		return { login: sdk.login };
	},
	useModalStatus: () => ({ isOpen: true }),
	usePrivy: () => sdk,
}));

vi.mock("next-themes", () => ({
	useTheme: () => ({ resolvedTheme: sdk.resolvedTheme }),
}));

beforeEach(() => {
	vi.clearAllMocks();
	sdk.authenticated = false;
	sdk.callbacks = null;
	sdk.resolvedTheme = "light";
	sdk.user = null;
});

it("maps the authenticated user and SDK session methods", () => {
	sdk.authenticated = true;
	sdk.user = {
		id: "privy-test-user",
		email: { address: "test@example.com" },
		wallet: { address: "0x12ab89cd" },
	};
	const publish = vi.fn<(auth: AuthState) => void>();
	render(<PrivyAuthProvider appId="unit-test-app" onAuthChange={publish} />);
	expect(publish).toHaveBeenLastCalledWith(
		expect.objectContaining({
			authenticated: true,
			getAccessToken: sdk.getAccessToken,
			logout: sdk.logout,
			user: {
				id: "privy-test-user",
				email: "test@example.com",
				walletAddress: "0x12ab89cd",
			},
		})
	);
});

it("settles the most recent login request on completion or cancellation", () => {
	const publish = vi.fn<(auth: AuthState) => void>();
	render(<PrivyAuthProvider appId="unit-test-app" onAuthChange={publish} />);
	const auth = publish.mock.lastCall?.[0];
	const { callbacks } = sdk;
	if (!(auth && callbacks)) {
		throw new Error("Missing mocked Privy login hooks.");
	}
	const first = vi.fn();
	const second = vi.fn();
	act(() => {
		auth.login({ onComplete: first });
		auth.login({ onComplete: second });
		callbacks.onError("invalid_credentials");
		callbacks.onComplete();
	});
	expect(sdk.login).toHaveBeenCalledOnce();
	expect(first).not.toHaveBeenCalled();
	expect(second).toHaveBeenCalledOnce();
	const onError = vi.fn();
	act(() => {
		auth.login({ onError });
		callbacks.onError("exited_auth_flow");
		callbacks.onError("exited_auth_flow");
	});
	expect(onError).toHaveBeenCalledOnce();
});

it("configures wallet and email login and updates the Privy theme", () => {
	const publish = vi.fn<(auth: AuthState) => void>();
	const provider = (
		<PrivyAuthProvider appId="unit-test-app" onAuthChange={publish} />
	);
	const { rerender } = render(provider);
	expect(sdk.providerConfig).toHaveBeenLastCalledWith({
		appearance: { theme: "light" },
		embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
		loginMethods: ["wallet", "email"],
	});
	sdk.resolvedTheme = "dark";
	rerender(<PrivyAuthProvider appId="unit-test-app" onAuthChange={publish} />);
	expect(sdk.providerConfig).toHaveBeenLastCalledWith(
		expect.objectContaining({ appearance: { theme: "dark" } })
	);
});
