"use client";

import dynamic from "next/dynamic";
import { memo, useState } from "react";

import { ENV } from "@/env";

import { AuthContext } from "./auth-context";
import { MockAuthProvider } from "./mock-auth-provider";
import {
	pendingAuth,
	UnconfiguredAuthProvider,
} from "./unconfigured-auth-provider";

const PrivyRuntime = memo(
	dynamic(
		() =>
			import("./privy-auth-provider").then(
				(module) => module.PrivyAuthProvider
			),
		{ ssr: false }
	)
);

const RealAuthProvider = ({
	appId,
	children,
}: {
	appId: string;
	children: React.ReactNode;
}) => {
	const [auth, setAuth] = useState(pendingAuth);
	return (
		<AuthContext value={auth}>
			<PrivyRuntime appId={appId} onAuthChange={setAuth} />
			{children}
		</AuthContext>
	);
};

export const AppAuthProvider = ({
	children,
}: {
	children: React.ReactNode;
}) => {
	if (ENV.NEXT_PUBLIC_API_MOCK) {
		return <MockAuthProvider>{children}</MockAuthProvider>;
	}
	const appId = ENV.NEXT_PUBLIC_PRIVY_APP_ID?.trim();
	if (!appId) {
		return <UnconfiguredAuthProvider>{children}</UnconfiguredAuthProvider>;
	}
	return <RealAuthProvider appId={appId}>{children}</RealAuthProvider>;
};
