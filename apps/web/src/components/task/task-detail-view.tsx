"use client";

import type { Task } from "@market-agent-web/api-client";
import { useGetTask } from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Button, buttonVariants } from "@market-agent-web/ui/components/button";
import { Empty } from "@market-agent-web/ui/components/empty";
import { cn } from "@market-agent-web/ui/lib/utils";
import { RefreshCw } from "lucide-react";
import { useState } from "react";

import { NotFoundState } from "@/components/not-found-state";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/messages/en";

import { MatchedAgents, useMatchedAgentsPage } from "./matched-agents";
import { TaskDetailSkeleton } from "./task-detail-skeleton";
import { TaskInfo, TaskSummary } from "./task-info";
import {
	TASK_RESULTS_HEADING_ID,
	TaskResults,
	useTaskResultsPage,
	visibleResultsPage,
} from "./task-results";

const NOT_FOUND_STATUS = 404;
const MAX_QUERY_RETRIES = 3;

const isNotFoundError = (error: unknown): boolean =>
	isApiError(error) && error.status === NOT_FOUND_STATUS;

/** 404 是确定的结果，不重试，立刻显示 404 页面；其他错误按 TanStack Query 默认重试 3 次。 */
const shouldRetry = (failureCount: number, error: unknown): boolean =>
	!isNotFoundError(error) && failureCount < MAX_QUERY_RETRIES;

const countMetric = (total: number | undefined, failed: boolean) =>
	total ??
	(failed
		? messages.taskDetail.countUnavailable
		: messages.taskDetail.countLoading);

const TaskContent = ({
	refreshingTask,
	refreshTask,
	showResults,
	task,
}: {
	refreshingTask: boolean;
	refreshTask: () => Promise<unknown>;
	showResults: boolean;
	task: Task;
}) => {
	const t = messages.taskDetail;
	const matched = useMatchedAgentsPage(task.id);
	const [resultPage, setResultPage] = useState(1);
	const [previewId, setPreviewId] = useState<string | null>(null);
	const results = useTaskResultsPage(task.id, resultPage, showResults);
	const resultData = visibleResultsPage(results);
	const finalResultId = resultData ? task.finalResultId : null;
	const refreshing =
		refreshingTask ||
		matched.agents.isFetching ||
		(showResults && results.isFetching);

	const refresh = async () => {
		if (!refreshing) {
			await Promise.all([
				refreshTask(),
				matched.agents.refetch(),
				showResults ? results.refetch() : undefined,
			]);
		}
	};

	const changeResultPage = (nextPage: number) => {
		setResultPage(nextPage);
		setPreviewId(null);
	};

	const openResults = () => {
		if (finalResultId) {
			setResultPage(1);
			setPreviewId(finalResultId);
		}
	};

	return (
		<article className="min-w-0 space-y-6 py-6 sm:py-8">
			<title>{t.documentTitle(task.title)}</title>
			<TaskInfo
				summary={
					<TaskSummary
						actions={
							<div className="flex flex-wrap gap-2">
								{showResults && resultData && resultData.total > 0 ? (
									<a
										className={cn(buttonVariants({ variant: "default" }))}
										href={`#${TASK_RESULTS_HEADING_ID}`}
										onClick={openResults}
									>
										{finalResultId ? t.viewFinalResult : t.viewResults}
									</a>
								) : null}
								{showResults ? (
									<Button
										aria-busy={refreshing}
										aria-disabled={refreshing}
										className="aria-disabled:opacity-50"
										onClick={refresh}
										type="button"
										variant="outline"
									>
										<RefreshCw
											aria-hidden="true"
											className={
												refreshing ? "motion-safe:animate-spin" : undefined
											}
										/>
										{t.refresh}
									</Button>
								) : null}
							</div>
						}
						matchedCount={countMetric(
							matched.agents.data?.total,
							matched.agents.isError
						)}
						resultCount={
							showResults
								? countMetric(resultData?.total, results.isError)
								: undefined
						}
						status={task.status}
					/>
				}
				task={task}
			/>
			<MatchedAgents
				{...matched}
				repostTaskId={showResults ? task.id : undefined}
			/>
			{showResults ? (
				<TaskResults
					activeId={previewId}
					onPageChange={changeResultPage}
					onPreviewChange={setPreviewId}
					page={resultPage}
					results={results}
					task={task}
				/>
			) : null}
		</article>
	);
};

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
				key={task.data.id}
				refreshingTask={task.isFetching}
				refreshTask={task.refetch}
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
