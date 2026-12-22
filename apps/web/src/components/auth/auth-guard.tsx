"use client";

import { Skeleton } from "@market-agent-web/ui/components/skeleton";

import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/messages/en";

import { LoginButton } from "./login-button";

export const AuthGuard = ({ children }: { children: React.ReactNode }) => {
	const { authenticated, ready } = useAuth();
	if (!ready) {
		return (
			<div className="space-y-3 py-8">
				<Skeleton aria-hidden="true" className="h-7 w-36" />
				<Skeleton aria-hidden="true" className="h-5 w-48" />
				<span aria-live="polite" className="sr-only">
					{messages.auth.loading}
				</span>
			</div>
		);
	}
	if (authenticated) {
		return children;
	}
	return (
		<section className="space-y-4 py-8">
			<h1 className="text-2xl font-semibold">{messages.auth.loginRequired}</h1>
			<LoginButton />
		</section>
	);
};
