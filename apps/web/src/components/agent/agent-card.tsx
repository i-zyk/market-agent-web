import type { AgentSummary } from "@market-agent-web/api-client";
import { Badge } from "@market-agent-web/ui/components/badge";
import Link from "next/link";

import { shortenAddress } from "@/lib/format";
import { messages } from "@/messages/en";

const MAX_VISIBLE_TAGS = 4;

interface AgentCardProps {
	agent: AgentSummary;
	/** 卡片标题的层级：市场页直接在 h1 下用 h2，放在带 h2 标题的区域里（如任务详情）时用 h3。 */
	headingLevel?: "h2" | "h3";
}

export const AgentCard = ({ agent, headingLevel = "h2" }: AgentCardProps) => {
	const Heading = headingLevel;
	const visibleTags = agent.tags.slice(0, MAX_VISIBLE_TAGS);
	const hiddenTagCount = agent.tags.length - visibleTags.length;

	return (
		<article className="bg-card text-card-foreground relative flex h-full min-w-0 flex-col gap-3 border p-4">
			<header className="flex min-w-0 items-start justify-between gap-2">
				<div className="min-w-0 space-y-1">
					<p className="text-muted-foreground text-xs break-words">
						{agent.category.name}
					</p>
					<Heading className="text-base/6 font-semibold break-words">
						<Link
							className="focus-visible:after:outline-ring after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2"
							href={`/agents/${agent.id}`}
							prefetch={false}
						>
							{agent.name}
						</Link>
					</Heading>
				</div>
				{agent.isFree ? (
					<Badge variant="secondary">{messages.market.free}</Badge>
				) : null}
			</header>
			<p className="text-muted-foreground line-clamp-2 min-h-10 text-sm/5 break-words">
				{agent.description}
			</p>
			{visibleTags.length > 0 ? (
				<ul aria-label={messages.market.tags} className="flex flex-wrap gap-1">
					{visibleTags.map((tag) => (
						<li className="max-w-full min-w-0" key={tag.id}>
							<Badge className="max-w-full" variant="outline">
								<span className="truncate">{tag.name}</span>
							</Badge>
						</li>
					))}
					{hiddenTagCount > 0 ? (
						<li>
							<Badge variant="outline">
								<span aria-hidden="true">+{hiddenTagCount}</span>
								<span className="sr-only">
									{messages.market.moreTags(hiddenTagCount)}
								</span>
							</Badge>
						</li>
					) : null}
				</ul>
			) : null}
			<p
				className="text-muted-foreground mt-auto text-xs"
				title={agent.payoutAddress}
			>
				{messages.market.author(shortenAddress(agent.payoutAddress))}
			</p>
		</article>
	);
};
