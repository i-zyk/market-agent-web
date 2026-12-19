"use client";

import { configureApiClient } from "@market-agent-web/api-client/custom-fetch";
import { useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef } from "react";

import { useAuth } from "@/lib/auth/auth-context";

export const ApiAuthBridge = () => {
	const { authenticated, getAccessToken, ready, user } = useAuth();
	const queryClient = useQueryClient();
	const previousAccount = useRef<string | null | undefined>(undefined);
	const account = authenticated ? (user?.id ?? null) : null;

	useLayoutEffect(() => {
		if (!ready) {
			return;
		}
		configureApiClient({ getAccessToken });
		const previous = previousAccount.current;
		previousAccount.current = account;
		if (previous === account || (previous === undefined && account === null)) {
			return;
		}
		queryClient.removeQueries({
			predicate: (query) => query.getObserversCount() === 0,
		});
		queryClient.getMutationCache().clear();
		// Reset mounted observers so they refetch using the new session.
		void queryClient.resetQueries();
	}, [account, getAccessToken, queryClient, ready]);

	return null;
};
