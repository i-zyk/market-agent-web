import { Skeleton } from "@market-agent-web/ui/components/skeleton";

import { messages } from "@/messages/en";

const SKELETON_CLASSES = "motion-reduce:animate-none";

/** 详情加载中的占位，布局与 `AgentDetailView` 的内容一致，避免数据到达后跳动。 */
export const AgentDetailSkeleton = () => (
	<div className="min-w-0 space-y-6 py-6 sm:py-8">
		<p className="sr-only" role="status">
			{messages.agentDetail.loading}
		</p>
		<div aria-hidden="true" className="min-w-0 space-y-6">
			<div className="space-y-3">
				<Skeleton className={`h-4 w-32 ${SKELETON_CLASSES}`} />
				<Skeleton className={`h-8 w-2/3 sm:h-9 ${SKELETON_CLASSES}`} />
				<div className="flex gap-2">
					<Skeleton className={`h-5 w-12 ${SKELETON_CLASSES}`} />
					<Skeleton className={`h-5 w-28 ${SKELETON_CLASSES}`} />
				</div>
			</div>
			<div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<div className="min-w-0 space-y-6">
					<div className="space-y-2 border p-4">
						<Skeleton className={`h-5 w-28 ${SKELETON_CLASSES}`} />
						<Skeleton className={`h-4 w-full ${SKELETON_CLASSES}`} />
						<Skeleton className={`h-4 w-full ${SKELETON_CLASSES}`} />
						<Skeleton className={`h-4 w-3/4 ${SKELETON_CLASSES}`} />
					</div>
					<div className="space-y-2 border p-4">
						<Skeleton className={`h-5 w-16 ${SKELETON_CLASSES}`} />
						<div className="flex flex-wrap gap-1">
							<Skeleton className={`h-5 w-14 ${SKELETON_CLASSES}`} />
							<Skeleton className={`h-5 w-20 ${SKELETON_CLASSES}`} />
							<Skeleton className={`h-5 w-12 ${SKELETON_CLASSES}`} />
						</div>
					</div>
				</div>
				<div className="space-y-2 border p-4">
					<Skeleton className={`h-5 w-20 ${SKELETON_CLASSES}`} />
					<Skeleton className={`h-4 w-full ${SKELETON_CLASSES}`} />
					<Skeleton className={`h-4 w-2/3 ${SKELETON_CLASSES}`} />
					<Skeleton className={`h-7 w-full ${SKELETON_CLASSES}`} />
				</div>
			</div>
		</div>
	</div>
);
