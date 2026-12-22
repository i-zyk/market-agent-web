import type { Metadata } from "next";
import { Suspense } from "react";

import { AgentMarketSkeleton } from "@/components/agent/agent-card-skeleton";
import { AgentMarket } from "@/components/agent/agent-market";
import { messages } from "@/messages/en";

export const metadata: Metadata = {
	title: { absolute: messages.pages.agents },
	description: messages.market.description,
};

const AgentsPage = () => (
	<div className="space-y-6 py-6 sm:py-8">
		<header className="space-y-2">
			<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
				{messages.pages.agents}
			</h1>
			<p className="text-muted-foreground text-sm">
				{messages.market.description}
			</p>
		</header>
		<Suspense fallback={<AgentMarketSkeleton />}>
			<AgentMarket />
		</Suspense>
	</div>
);

export default AgentsPage;
