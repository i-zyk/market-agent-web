"use client";

import type { Task, TaskResult } from "@market-agent-web/api-client";
import {
	getListTaskResultsQueryKey,
	useListTaskResults,
} from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Button } from "@market-agent-web/ui/components/button";
import { Empty } from "@market-agent-web/ui/components/empty";
import { Skeleton } from "@market-agent-web/ui/components/skeleton";
import type { ReactNode } from "react";
import { useState } from "react";

import { PaginationBar } from "@/components/pagination-bar";
import { keepPreviousPage } from "@/lib/keep-previous-page";
import { messages } from "@/messages/en";

import {
	canSelectFinal,
	SelectFinalButton,
	useSelectFinal,
} from "./select-final-button";
import {
	TASK_SECTION_CLASSES,
	TASK_SECTION_HEADING_CLASSES,
} from "./task-info";
import { TaskResultItem } from "./task-result-item";

export const TASK_RESULTS_PAGE_SIZE = 20;
const UNAUTHORIZED_STATUS = 401;
const FORBIDDEN_STATUS = 403;
const MAX_QUERY_RETRIES = 3;
const SKELETON_KEYS = [1, 2];

const hasStatus = (error: unknown, status: number): boolean =>
	isApiError(error) && error.status === status;

const isAccessDenied = (error: unknown): boolean =>
	hasStatus(error, UNAUTHORIZED_STATUS) || hasStatus(error, FORBIDDEN_STATUS);

/** 401、403 是确定的结果（会话失效，或 `ownedByMe` 与后端不一致），不重试；其他错误按默认重试 3 次。 */
const shouldRetry = (failureCount: number, error: unknown): boolean =>
	!isAccessDenied(error) && failureCount < MAX_QUERY_RETRIES;

const isFinalResult = (task: Task, result: TaskResult): boolean =>
	result.isFinal || result.id === task.finalResultId;

/** 最终结果排在最前面（只调整显示顺序），其余保持后端返回的顺序。 */
const finalFirst = (
	task: Task,
	results: readonly TaskResult[]
): TaskResult[] => [
	...results.filter((result) => isFinalResult(task, result)),
	...results.filter((result) => !isFinalResult(task, result)),
];

const TaskResultsSkeleton = () => (
	<div>
		<p className="sr-only" role="status">
			{messages.taskDetail.loadingResults}
		</p>
		<div aria-hidden="true" className="space-y-3">
			{SKELETON_KEYS.map((key) => (
				<div className="space-y-2 border p-4" key={key}>
					<Skeleton className="h-4 w-32 motion-reduce:animate-none" />
					<Skeleton className="h-3 w-24 motion-reduce:animate-none" />
					<Skeleton className="h-4 w-full motion-reduce:animate-none" />
				</div>
			))}
		</div>
	</div>
);

/**
 * 交付结果（R08-AC5 ~ R08-AC7），只在任务发布者查看时渲染，因此非发布者不会请求结果接口。
 */
export const TaskResults = ({ task }: { task: Task }) => {
	const t = messages.taskDetail;
	const [page, setPage] = useState<number>(1);
	const results = useListTaskResults(
		task.id,
		{ page, pageSize: TASK_RESULTS_PAGE_SIZE },
		{
			query: {
				enabled: task.ownedByMe,
				meta: { requiresFreshOwnership: true },
				placeholderData: keepPreviousPage(
					getListTaskResultsQueryKey(task.id)[0]
				),
				retry: shouldRetry,
			},
		}
	);
	const { select, pendingResultId } = useSelectFinal(task.id);
	const selectable = canSelectFinal(task) && pendingResultId === null;

	// 重新获取被拒（401/403）时，TanStack Query 仍保留上次成功的数据；以后端最新的判断为准，
	// 先处理拒绝，不再显示缓存里的结果和操作按钮。
	let content: ReactNode;
	if (hasStatus(results.error, FORBIDDEN_STATUS)) {
		content = (
			<p className="text-muted-foreground text-sm">{t.resultsForbidden}</p>
		);
	} else if (results.data && !isAccessDenied(results.error)) {
		const { items, total, pageSize } = results.data;
		content =
			items.length === 0 ? (
				<p className="text-muted-foreground text-sm">{t.noResults}</p>
			) : (
				<>
					<ul className="space-y-3">
						{finalFirst(task, items).map((result) => {
							const isFinal = isFinalResult(task, result);
							return (
								<li key={result.id}>
									<TaskResultItem
										action={
											<SelectFinalButton
												agentName={result.agent.name}
												disabled={!selectable || isFinal}
												onSelect={select}
												pending={pendingResultId === result.id}
												resultId={result.id}
											/>
										}
										isFinal={isFinal}
										result={result}
									/>
								</li>
							);
						})}
					</ul>
					<PaginationBar
						onPageChange={setPage}
						page={page}
						pageCount={Math.ceil(total / pageSize)}
					/>
				</>
			);
	} else if (results.isError) {
		const retry = async () => {
			await results.refetch();
		};
		content = (
			<Empty className="border">
				<p role="alert">{t.resultsLoadFailed}</p>
				<Button
					disabled={results.isFetching}
					onClick={retry}
					type="button"
					variant="outline"
				>
					{t.retry}
				</Button>
			</Empty>
		);
	} else {
		content = <TaskResultsSkeleton />;
	}

	return (
		<section
			aria-busy={results.isFetching}
			aria-labelledby="task-results"
			className={TASK_SECTION_CLASSES}
		>
			<h2 className={TASK_SECTION_HEADING_CLASSES} id="task-results">
				{t.results}
			</h2>
			{content}
		</section>
	);
};
