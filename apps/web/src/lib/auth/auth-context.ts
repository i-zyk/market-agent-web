"use client";

import { createContext, useContext } from "react";

export interface AuthUser {
	email: string | null;
	id: string;
	walletAddress: string | null;
}

export interface LoginCallbacks {
	onComplete?: () => void;
	onError?: () => void;
}

export interface AuthState {
	authenticated: boolean;
	getAccessToken: () => Promise<string | null>;
	login: (callbacks?: LoginCallbacks) => void;
	logout: () => Promise<void>;
	ready: boolean;
	user: AuthUser | null;
}

export const AuthContext = createContext<AuthState | null>(null);

export const useAuth = (): AuthState => {
	const auth = useContext(AuthContext);
	if (!auth) {
		throw new Error("useAuth must be used within the app auth provider.");
	}
	return auth;
};
