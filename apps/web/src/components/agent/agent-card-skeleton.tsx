import { Skeleton } from "@market-agent-web/ui/components/skeleton";

import { messages } from "@/messages/en";

export const MARKET_GRID_CLASSES =
	"grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

const SKELETON_KEYS = [1, 2, 3, 4, 5, 6, 7, 8];

export const AgentCardSkeleton = () => (
	<div
		aria-hidden="true"
		className="bg-card flex h-full min-w-0 flex-col gap-3 border p-4"
	>
		<div className="flex items-start justify-between gap-2">
			<div className="min-w-0 flex-1 space-y-1">
				<Skeleton className="h-4 w-1/3 motion-reduce:animate-none" />
				<Skeleton className="h-6 w-3/4 motion-reduce:animate-none" />
			</div>
			<Skeleton className="h-5 w-10 motion-reduce:animate-none" />
		</div>
		<div className="flex h-10 flex-col justify-center gap-1">
			<Skeleton className="h-3 w-full motion-reduce:animate-none" />
			<Skeleton className="h-3 w-3/4 motion-reduce:animate-none" />
		</div>
		<div className="flex gap-1">
			<Skeleton className="h-5 w-12 motion-reduce:animate-none" />
			<Skeleton className="h-5 w-16 motion-reduce:animate-none" />
			<Skeleton className="h-5 w-10 motion-reduce:animate-none" />
		</div>
		<Skeleton className="mt-auto h-4 w-24 motion-reduce:animate-none" />
	</div>
);

export const AgentMarketSkeleton = () => (
	<div>
		<p className="sr-only" role="status">
			{messages.market.loading}
		</p>
		<div className={MARKET_GRID_CLASSES}>
			{SKELETON_KEYS.map((key) => (
				<AgentCardSkeleton key={key} />
			))}
		</div>
	</div>
);
