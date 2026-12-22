"use client";

import { toast } from "sonner";

import { messages } from "@/messages/en";
import type { AuthState } from "./auth-context";
import { AuthContext } from "./auth-context";

export const pendingAuth: AuthState = {
	authenticated: false,
	getAccessToken: async () => null,
	login: (callbacks) => callbacks?.onError?.(),
	logout: async () => undefined,
	ready: false,
	user: null,
};

const unconfiguredAuth: AuthState = {
	...pendingAuth,
	login: (callbacks) => {
		toast.error(messages.auth.loginNotConfigured);
		callbacks?.onError?.();
	},
	ready: true,
};

export const UnconfiguredAuthProvider = ({
	children,
}: {
	children: React.ReactNode;
}) => <AuthContext value={unconfiguredAuth}>{children}</AuthContext>;
