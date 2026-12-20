"use client";

import type { OwnedAgent } from "@market-agent-web/api-client";
import {
	getListMyAgentsQueryKey,
	useListMyAgents,
} from "@market-agent-web/api-client";
import { Badge } from "@market-agent-web/ui/components/badge";
import { buttonVariants } from "@market-agent-web/ui/components/button";
import { cn } from "@market-agent-web/ui/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";

import { PaginationBar } from "@/components/pagination-bar";
import { keepPreviousPage } from "@/lib/keep-previous-page";
import { messages } from "@/messages/en";

import { AgentStatusToggle } from "./agent-status-toggle";
import { ListEmpty, ListLoadError, ListSkeleton } from "./list-states";
import { getPageCount, usePageClamp } from "./use-list-page";

export const MY_AGENTS_PAGE_SIZE = 20;

const AgentStatusBadge = ({ listed }: { listed: boolean }) => {
	const t = messages.userCenter.agents;
	return listed ? (
		<Badge variant="secondary">{t.listed}</Badge>
	) : (
		<Badge variant="outline">{t.unlisted}</Badge>
	);
};

const AgentRow = ({ agent }: { agent: OwnedAgent }) => {
	const t = messages.userCenter.agents;
	return (
		<li className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
			<div className="min-w-0 space-y-1">
				<p className="text-muted-foreground text-xs break-words">
					{agent.category.name}
				</p>
				<h2 className="text-sm font-semibold break-words">
					<Link
						className="hover:underline"
						href={`/agents/${agent.id}`}
						prefetch={false}
					>
						{agent.name}
					</Link>
				</h2>
				<AgentStatusBadge listed={agent.status === "listed"} />
			</div>
			<div className="flex shrink-0 flex-wrap gap-2">
				<Link
					aria-label={t.editLabel(agent.name)}
					className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
					href={`/agents/${agent.id}/edit`}
					prefetch={false}
				>
					{t.edit}
				</Link>
				<AgentStatusToggle agent={agent} />
			</div>
		</li>
	);
};

/** My Agents（R09-AC3）：我上传的 Agent，包括已下架的，按创建时间从新到旧（以后端为准）。 */
export const MyAgentsTab = () => {
	const t = messages.userCenter.agents;
	const [page, setPage] = useState<number>(1);
	const agents = useListMyAgents(
		{ page, pageSize: MY_AGENTS_PAGE_SIZE },
		{
			query: {
				placeholderData: keepPreviousPage(getListMyAgentsQueryKey()[0]),
			},
		}
	);
	const isClampingPage = usePageClamp({
		data: agents.data,
		isPlaceholderData: agents.isPlaceholderData,
		page,
		setPage,
	});

	let content: ReactNode;
	if (agents.isError && !agents.data) {
		content = (
			<ListLoadError
				message={t.loadFailed}
				onRetry={agents.refetch}
				retrying={agents.isFetching}
			/>
		);
	} else if (!agents.data || isClampingPage) {
		content = <ListSkeleton label={t.loading} />;
	} else if (agents.data.items.length === 0) {
		content = (
			<ListEmpty message={t.empty}>
				<Link
					className={cn(buttonVariants({ variant: "default" }))}
					href="/agents/new"
				>
					{t.upload}
				</Link>
			</ListEmpty>
		);
	} else {
		content = (
			<>
				<ul aria-label={t.list} className="divide-y border">
					{agents.data.items.map((agent) => (
						<AgentRow agent={agent} key={agent.id} />
					))}
				</ul>
				<PaginationBar
					onPageChange={setPage}
					page={page}
					pageCount={getPageCount(agents.data)}
				/>
			</>
		);
	}

	return (
		<div aria-busy={agents.isFetching} className="space-y-4">
			{content}
		</div>
	);
};
