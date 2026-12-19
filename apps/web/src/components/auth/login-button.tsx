"use client";

import { Button } from "@market-agent-web/ui/components/button";
import { Skeleton } from "@market-agent-web/ui/components/skeleton";
import type { Ref } from "react";

import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/messages/en";

export const LoginButton = ({ ref }: { ref?: Ref<HTMLButtonElement> }) => {
	const { login, ready } = useAuth();
	const startLogin = () => login();

	if (!ready) {
		return (
			<div>
				<Skeleton aria-hidden="true" className="h-8 w-16" />
				<span aria-live="polite" className="sr-only">
					{messages.auth.loading}
				</span>
			</div>
		);
	}
	return (
		<Button onClick={startLogin} ref={ref} type="button">
			{messages.auth.logIn}
		</Button>
	);
};
