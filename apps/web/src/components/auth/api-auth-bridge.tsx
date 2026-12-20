"use client";

import { configureApiClient } from "@market-agent-web/api-client/custom-fetch";
import { useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef } from "react";

import { useAuth } from "@/lib/auth/auth-context";
import { setSessionAccount } from "@/lib/auth/session-account";

export const ApiAuthBridge = () => {
	const { authenticated, getAccessToken, ready, user } = useAuth();
	const queryClient = useQueryClient();
	const previousAccount = useRef<string | null | undefined>(undefined);
	const account = authenticated ? (user?.id ?? null) : null;

	useLayoutEffect(() => {
		// 供 `useSessionCheck` 判断进行中的请求返回时是否还是同一会话。
		setSessionAccount(account);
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
			// Drop result queries even while observed. The new session must first
			// reload the task and establish ownership before fetching its results.
			predicate: (query) =>
				query.getObserversCount() === 0 ||
				query.meta?.requiresFreshOwnership === true,
		});
		queryClient.getMutationCache().clear();
		// Reset mounted observers so they refetch using the new session.
		void queryClient.resetQueries();
	}, [account, getAccessToken, queryClient, ready]);

	return null;
};
