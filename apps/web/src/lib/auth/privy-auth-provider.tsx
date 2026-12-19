"use client";

import {
	PrivyProvider,
	useLogin,
	useModalStatus,
	usePrivy,
} from "@privy-io/react-auth";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useRef } from "react";

import type { AuthState, LoginCallbacks } from "./auth-context";

interface PrivyAuthProviderProps {
	appId: string;
	onAuthChange: (auth: AuthState) => void;
}

const PrivyAuthBridge = ({
	onAuthChange,
}: Pick<PrivyAuthProviderProps, "onAuthChange">) => {
	const { authenticated, getAccessToken, logout, ready, user } = usePrivy();
	const { isOpen } = useModalStatus();
	const pending = useRef<LoginCallbacks | null>(null);
	const userId = user?.id;
	const email = user?.email?.address ?? null;
	const walletAddress = user?.wallet?.address ?? null;
	const { login: openLogin } = useLogin({
		onComplete: () => {
			const callbacks = pending.current;
			pending.current = null;
			callbacks?.onComplete?.();
		},
		onError: (error) => {
			// Privy can report a retryable error without closing the login dialog.
			if (
				error === "invalid_credentials" ||
				(isOpen && error !== "exited_auth_flow")
			) {
				return;
			}
			const callbacks = pending.current;
			pending.current = null;
			callbacks?.onError?.();
		},
	});

	const login = useCallback(
		(callbacks?: LoginCallbacks) => {
			if (!ready) {
				callbacks?.onError?.();
				return;
			}
			if (authenticated) {
				callbacks?.onComplete?.();
				return;
			}
			const loginInProgress = pending.current !== null;
			pending.current = callbacks ?? {};
			if (!loginInProgress) {
				openLogin();
			}
		},
		[authenticated, openLogin, ready]
	);

	useEffect(() => {
		onAuthChange({
			authenticated,
			getAccessToken,
			login,
			logout,
			ready,
			user: userId ? { id: userId, email, walletAddress } : null,
		});
	}, [
		authenticated,
		email,
		getAccessToken,
		login,
		logout,
		onAuthChange,
		ready,
		userId,
		walletAddress,
	]);

	return null;
};

export const PrivyAuthProvider = ({
	appId,
	onAuthChange,
}: PrivyAuthProviderProps) => {
	const { resolvedTheme } = useTheme();
	return (
		<PrivyProvider
			appId={appId}
			config={{
				appearance: { theme: resolvedTheme === "dark" ? "dark" : "light" },
				embeddedWallets: {
					ethereum: { createOnLogin: "users-without-wallets" },
				},
				loginMethods: ["wallet", "email"],
			}}
		>
			<PrivyAuthBridge onAuthChange={onAuthChange} />
		</PrivyProvider>
	);
};
