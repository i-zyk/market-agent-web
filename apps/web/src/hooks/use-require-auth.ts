"use client";

import { useEffect, useRef } from "react";

import { useAuth } from "@/lib/auth/auth-context";

export const useRequireAuth = () => {
	const { authenticated, login, ready } = useAuth();
	const pendingAction = useRef<(() => void) | null>(null);

	useEffect(
		() => () => {
			pendingAction.current = null;
		},
		[]
	);

	const complete = () => {
		const action = pendingAction.current;
		pendingAction.current = null;
		action?.();
	};
	const cancel = () => {
		pendingAction.current = null;
	};

	return (action: () => void) => {
		if (!ready) {
			return;
		}
		if (authenticated) {
			action();
			return;
		}
		pendingAction.current = action;
		login({ onComplete: complete, onError: cancel });
	};
};
