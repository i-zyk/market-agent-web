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
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@market-agent-web/ui/components/tabs";
import { FileText } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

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
import { isSafeHttpUrl, TaskResultItem } from "./task-result-item";

export const TASK_RESULTS_HEADING_ID = "task-results";
const TASK_RESULTS_PAGE_SIZE = 20;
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

export const useTaskResultsPage = (
	taskId: string,
	page: number,
	enabled: boolean
) =>
	useListTaskResults(
		taskId,
		{ page, pageSize: TASK_RESULTS_PAGE_SIZE },
		{
			query: {
				enabled,
				meta: { requiresFreshOwnership: true },
				placeholderData: keepPreviousPage(
					getListTaskResultsQueryKey(taskId)[0]
				),
				retry: shouldRetry,
			},
		}
	);

/** 后端重新拒绝访问时，查询仍可能保留之前的数据。 */
export const visibleResultsPage = ({
	data,
	error,
}: ReturnType<typeof useTaskResultsPage>) =>
	isAccessDenied(error) ? undefined : data;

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

interface ResultGalleryProps {
	activeId: string | null;
	items: readonly TaskResult[];
	onPreviewChange: (id: string) => void;
	task: Task;
}

const ResultThumbnail = ({ result }: { result: TaskResult }) => {
	if (result.contentType === "image" && isSafeHttpUrl(result.content)) {
		return (
			<Image
				alt=""
				aria-hidden="true"
				className="bg-muted size-8 shrink-0 object-cover"
				height={32}
				src={result.content}
				unoptimized
				width={32}
			/>
		);
	}
	return <FileText aria-hidden="true" className="shrink-0" />;
};

const ResultGallery = ({
	activeId,
	items,
	onPreviewChange,
	task,
}: ResultGalleryProps) => {
	const { select, pendingResultId } = useSelectFinal(task.id);
	const selectable = canSelectFinal(task) && pendingResultId === null;
	const activeResult =
		items.find((item) => item.id === activeId) ??
		items.find((item) => isFinalResult(task, item)) ??
		items[0];
	const t = messages.taskDetail;
	return (
		<Tabs
			className="min-w-0"
			onValueChange={onPreviewChange}
			value={activeResult?.id ?? null}
		>
			<TabsList
				activateOnFocus
				aria-label={t.chooseResult}
				className="max-w-full justify-start gap-1 overflow-x-auto p-1.5 group-data-horizontal/tabs:h-auto"
			>
				{items.map((result) => (
					<TabsTrigger
						className="data-active:border-primary h-auto min-h-10 max-w-full flex-none whitespace-normal"
						key={result.id}
						value={result.id}
					>
						<ResultThumbnail result={result} />
						<span className="min-w-0 text-left wrap-anywhere">
							{result.agent.name}
						</span>
					</TabsTrigger>
				))}
			</TabsList>
			{items.map((result) => {
				const isFinal = isFinalResult(task, result);
				return (
					<TabsContent className="min-w-0" key={result.id} value={result.id}>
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
					</TabsContent>
				);
			})}
		</Tabs>
	);
};

interface TaskResultsProps {
	activeId: string | null;
	onPageChange: (page: number) => void;
	onPreviewChange: (id: string) => void;
	page: number;
	results: ReturnType<typeof useTaskResultsPage>;
	task: Task;
}

export const TaskResults = ({
	activeId,
	onPageChange,
	onPreviewChange,
	page,
	results,
	task,
}: TaskResultsProps) => {
	const t = messages.taskDetail;
	const data = visibleResultsPage(results);

	// 重新获取被拒（401/403）时，TanStack Query 仍保留上次成功的数据；以后端最新的判断为准，
	// 先处理拒绝，不再显示缓存里的结果和操作按钮。
	let content: ReactNode;
	if (hasStatus(results.error, FORBIDDEN_STATUS)) {
		content = (
			<p className="text-muted-foreground text-sm">{t.resultsForbidden}</p>
		);
	} else if (data) {
		const { items, total, pageSize } = data;
		content =
			items.length === 0 ? (
				<p className="text-muted-foreground text-sm">{t.noResults}</p>
			) : (
				<>
					<ResultGallery
						activeId={activeId}
						items={items}
						onPreviewChange={onPreviewChange}
						task={task}
					/>
					<PaginationBar
						onPageChange={onPageChange}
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
			aria-labelledby={TASK_RESULTS_HEADING_ID}
			className={TASK_SECTION_CLASSES}
		>
			<h2
				className={`${TASK_SECTION_HEADING_CLASSES} scroll-mt-20`}
				id={TASK_RESULTS_HEADING_ID}
				tabIndex={-1}
			>
				{t.results}
			</h2>
			{content}
		</section>
	);
};
