"use client";

import type { Task } from "@market-agent-web/api-client";
import { useGetTask } from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Button } from "@market-agent-web/ui/components/button";
import { Empty } from "@market-agent-web/ui/components/empty";

import { NotFoundState } from "@/components/not-found-state";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/messages/en";

import { MatchedAgents } from "./matched-agents";
import { TaskDetailSkeleton } from "./task-detail-skeleton";
import { TaskInfo } from "./task-info";
import { TaskResults } from "./task-results";

const NOT_FOUND_STATUS = 404;
const MAX_QUERY_RETRIES = 3;

const isNotFoundError = (error: unknown): boolean =>
	isApiError(error) && error.status === NOT_FOUND_STATUS;

/** 404 是确定的结果，不重试，立刻显示 404 页面；其他错误按 TanStack Query 默认重试 3 次。 */
const shouldRetry = (failureCount: number, error: unknown): boolean =>
	!isNotFoundError(error) && failureCount < MAX_QUERY_RETRIES;

const TaskContent = ({
	showResults,
	task,
}: {
	showResults: boolean;
	task: Task;
}) => (
	<article className="min-w-0 space-y-6 py-6 sm:py-8">
		<title>{messages.taskDetail.documentTitle(task.title)}</title>
		<TaskInfo task={task} />
		<MatchedAgents taskId={task.id} />
		{/* 是否发布者以后端返回的 ownedByMe 为准；非发布者不渲染结果区，也就不会请求结果接口（R08-AC8）。 */}
		{showResults ? <TaskResults task={task} /> : null}
	</article>
);

export const TaskDetailView = ({ taskId }: { taskId: string }) => {
	const { authenticated, ready } = useAuth();
	// 等登录状态恢复后再请求：否则真实模式下请求可能不带 token，发布者会先被当成访客（ownedByMe=false）。
	const task = useGetTask(taskId, {
		query: { enabled: ready, retry: shouldRetry },
	});

	if (!ready) {
		return <TaskDetailSkeleton />;
	}
	if (isNotFoundError(task.error)) {
		return (
			<>
				<title>{messages.taskDetail.notFoundTitle}</title>
				<NotFoundState />
			</>
		);
	}
	if (task.data) {
		return (
			<TaskContent
				showResults={authenticated && task.data.ownedByMe}
				task={task.data}
			/>
		);
	}
	if (task.isError) {
		const retry = async () => {
			await task.refetch();
		};
		return (
			<div className="py-6 sm:py-8">
				<Empty className="border">
					<p role="alert">{messages.taskDetail.loadFailed}</p>
					<Button
						disabled={task.isFetching}
						onClick={retry}
						type="button"
						variant="outline"
					>
						{messages.taskDetail.retry}
					</Button>
				</Empty>
			</div>
		);
	}
	return <TaskDetailSkeleton />;
};
