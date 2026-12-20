"use client";

import {
	getListTaskMatchedAgentsQueryKey,
	useListTaskMatchedAgents,
} from "@market-agent-web/api-client";
import { Button } from "@market-agent-web/ui/components/button";
import { Empty } from "@market-agent-web/ui/components/empty";
import type { ReactNode } from "react";
import { useState } from "react";

import { AgentCard } from "@/components/agent/agent-card";
import {
	AgentCardSkeleton,
	MARKET_GRID_CLASSES,
} from "@/components/agent/agent-card-skeleton";
import { PaginationBar } from "@/components/pagination-bar";
import { keepPreviousPage } from "@/lib/keep-previous-page";
import { messages } from "@/messages/en";

import {
	TASK_SECTION_CLASSES,
	TASK_SECTION_HEADING_CLASSES,
} from "./task-info";

export const MATCHED_AGENTS_PAGE_SIZE = 20;
const SKELETON_KEYS = [1, 2, 3, 4];

const MatchedAgentsSkeleton = () => (
	<div>
		<p className="sr-only" role="status">
			{messages.taskDetail.loadingAgents}
		</p>
		<div className={MARKET_GRID_CLASSES}>
			{SKELETON_KEYS.map((key) => (
				<AgentCardSkeleton key={key} />
			))}
		</div>
	</div>
);

/**
 * 匹配到的 Agent（R08-AC3、R08-AC4）：列表和顺序以后端为准，复用市场的卡片；
 * 页码只保存在组件 state 里，不同步到 URL。
 */
export const MatchedAgents = ({ taskId }: { taskId: string }) => {
	const t = messages.taskDetail;
	const [page, setPage] = useState<number>(1);
	const agents = useListTaskMatchedAgents(
		taskId,
		{ page, pageSize: MATCHED_AGENTS_PAGE_SIZE },
		{
			query: {
				placeholderData: keepPreviousPage(
					getListTaskMatchedAgentsQueryKey(taskId)[0]
				),
			},
		}
	);

	let content: ReactNode;
	if (agents.data) {
		const { items, total, pageSize } = agents.data;
		content =
			items.length === 0 ? (
				<p className="text-muted-foreground text-sm">{t.noMatchedAgents}</p>
			) : (
				<>
					<ul className={MARKET_GRID_CLASSES}>
						{items.map((agent) => (
							<li className="min-w-0" key={agent.id}>
								<AgentCard agent={agent} headingLevel="h3" />
							</li>
						))}
					</ul>
					<PaginationBar
						onPageChange={setPage}
						page={page}
						pageCount={Math.ceil(total / pageSize)}
					/>
				</>
			);
	} else if (agents.isError) {
		const retry = async () => {
			await agents.refetch();
		};
		content = (
			<Empty className="border">
				<p role="alert">{t.agentsLoadFailed}</p>
				<Button
					disabled={agents.isFetching}
					onClick={retry}
					type="button"
					variant="outline"
				>
					{t.retry}
				</Button>
			</Empty>
		);
	} else {
		content = <MatchedAgentsSkeleton />;
	}

	return (
		<section
			aria-busy={agents.isFetching}
			aria-labelledby="task-matched-agents"
			className={TASK_SECTION_CLASSES}
		>
			<h2 className={TASK_SECTION_HEADING_CLASSES} id="task-matched-agents">
				{t.matchedAgents}
			</h2>
			<p className="text-muted-foreground text-sm">{t.matchingRule}</p>
			{content}
		</section>
	);
};
