"use client";

import {
	createMockAccessToken,
	MOCK_USER,
} from "@market-agent-web/api-client/mocks/auth";
import { useEffect, useRef, useState } from "react";

import { MockLoginDialog } from "@/components/auth/mock-login-dialog";
import type { LoginCallbacks } from "./auth-context";
import { AuthContext } from "./auth-context";

const MOCK_AUTH_KEY = "market-agent-web:mock-auth:v1";

const readMockSession = (): boolean => {
	try {
		return localStorage.getItem(MOCK_AUTH_KEY) === MOCK_USER.id;
	} catch {
		return false;
	}
};

const writeMockSession = (authenticated: boolean): void => {
	try {
		if (authenticated) {
			localStorage.setItem(MOCK_AUTH_KEY, MOCK_USER.id);
			return;
		}
		localStorage.removeItem(MOCK_AUTH_KEY);
	} catch {
		// Storage may be unavailable. The in-memory session still works.
	}
};

export const MockAuthProvider = ({
	children,
}: {
	children: React.ReactNode;
}) => {
	const [session, setSession] = useState<boolean | null>(null);
	const [dialogOpen, setDialogOpen] = useState(false);
	const currentSession = useRef<boolean>(false);
	const pending = useRef<LoginCallbacks | null>(null);

	useEffect(() => {
		const authenticated = readMockSession();
		currentSession.current = authenticated;
		setSession(authenticated);
	}, []);

	const updateSession = (signedIn: boolean) => {
		currentSession.current = signedIn;
		writeMockSession(signedIn);
		setSession(signedIn);
	};

	const dismissDialog = () => {
		const callbacks = pending.current;
		pending.current = null;
		setDialogOpen(false);
		return callbacks;
	};

	const login = (callbacks?: LoginCallbacks) => {
		if (currentSession.current) {
			callbacks?.onComplete?.();
			return;
		}
		pending.current = callbacks ?? null;
		setDialogOpen(true);
	};

	const confirmLogin = () => {
		const callbacks = dismissDialog();
		updateSession(true);
		callbacks?.onComplete?.();
	};

	const cancelLogin = () => {
		dismissDialog()?.onError?.();
	};

	const authenticated = session === true;
	return (
		<AuthContext
			value={{
				authenticated,
				getAccessToken: async () =>
					currentSession.current ? createMockAccessToken(MOCK_USER.id) : null,
				login,
				logout: async () => updateSession(false),
				ready: session !== null,
				user: authenticated ? MOCK_USER : null,
			}}
		>
			{children}
			<MockLoginDialog
				onCancel={cancelLogin}
				onConfirm={confirmLogin}
				open={dialogOpen}
			/>
		</AuthContext>
	);
};
