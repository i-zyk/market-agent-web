"use client";

import type { Task } from "@market-agent-web/api-client";
import {
	getListMyTasksQueryKey,
	TaskStatus,
	useListMyTasks,
} from "@market-agent-web/api-client";
import { Button, buttonVariants } from "@market-agent-web/ui/components/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@market-agent-web/ui/components/select";
import { cn } from "@market-agent-web/ui/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { PaginationBar } from "@/components/pagination-bar";
import {
	TASK_STATUS_META,
	TaskStatusBadge,
} from "@/components/task/task-status-badge";
import { formatDate } from "@/lib/format";
import { messages } from "@/messages/en";

import { ListEmpty, ListLoadError, ListSkeleton } from "./list-states";
import { getPageCount, usePageClamp } from "./use-list-page";

export const MY_TASKS_PAGE_SIZE = 20;
const [MY_TASKS_PATH] = getListMyTasksQueryKey();

const STATUS_OPTIONS: readonly { label: string; value: TaskStatus | null }[] = [
	{ label: messages.userCenter.tasks.allStatuses, value: null },
	...Object.values(TaskStatus).map((status) => ({
		label: TASK_STATUS_META[status].label,
		value: status,
	})),
];

interface PreviousQuery {
	queryKey: readonly unknown[];
}

const readStatusParam = (params: unknown): unknown =>
	params && typeof params === "object" && "status" in params
		? params.status
		: undefined;

/**
 * 翻页时保留上一页的数据（分页条不卸载，焦点留在页码上）；换了状态筛选就不沿用，
 * 直接显示骨架，避免把别的状态的任务当成筛选结果。
 */
const keepPreviousPageOfStatus =
	(status: TaskStatus | undefined) =>
	<TData,>(
		previousData: TData | undefined,
		previousQuery: PreviousQuery | undefined
	): TData | undefined => {
		if (previousQuery?.queryKey[0] !== MY_TASKS_PATH) {
			return;
		}
		return readStatusParam(previousQuery.queryKey[1]) === status
			? previousData
			: undefined;
	};

const TaskRow = ({ task }: { task: Task }) => {
	const t = messages.userCenter.tasks;
	return (
		<li className="hover:bg-muted/50 relative flex min-w-0 flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
			<div className="min-w-0 space-y-1">
				<h2 className="text-sm font-semibold break-words">
					<Link
						className="focus-visible:after:outline-ring after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2"
						href={`/tasks/${task.id}`}
						prefetch={false}
					>
						{task.title}
					</Link>
				</h2>
				<p className="text-muted-foreground text-xs break-words">
					{task.category.name}
				</p>
			</div>
			<dl className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs">
				<div>
					<dt className="sr-only">{t.status}</dt>
					<dd>
						<TaskStatusBadge status={task.status} />
					</dd>
				</div>
				<div className="flex gap-1">
					<dt className="text-muted-foreground">{t.budget}</dt>
					<dd className="font-medium">{t.budgetValue(task.budget)}</dd>
				</div>
				<div className="flex gap-1">
					<dt className="text-muted-foreground">{t.postedOn}</dt>
					<dd>
						<time dateTime={task.createdAt}>{formatDate(task.createdAt)}</time>
					</dd>
				</div>
			</dl>
		</li>
	);
};

const PostTaskLink = () => (
	<Link
		className={cn(buttonVariants({ variant: "default" }))}
		href="/tasks/new"
	>
		{messages.userCenter.tasks.postTask}
	</Link>
);

/** My Tasks（R09-AC2）：我发布的任务，可按状态筛选，按发布时间从新到旧（以后端为准）。 */
export const MyTasksTab = () => {
	const t = messages.userCenter.tasks;
	const statusLabelId = useId();
	const [status, setStatus] = useState<TaskStatus | null>(null);
	const [page, setPage] = useState<number>(1);
	const statusParam = status ?? undefined;
	const tasks = useListMyTasks(
		{ status: statusParam, page, pageSize: MY_TASKS_PAGE_SIZE },
		{ query: { placeholderData: keepPreviousPageOfStatus(statusParam) } }
	);
	const isClampingPage = usePageClamp({
		data: tasks.data,
		isPlaceholderData: tasks.isPlaceholderData,
		page,
		setPage,
	});

	const changeStatus = (next: TaskStatus | null) => {
		setStatus(next);
		setPage(1);
	};
	const showAll = () => changeStatus(null);

	let content: ReactNode;
	if (tasks.isError && !tasks.data) {
		content = (
			<ListLoadError
				message={t.loadFailed}
				onRetry={tasks.refetch}
				retrying={tasks.isFetching}
			/>
		);
	} else if (!tasks.data || isClampingPage) {
		content = <ListSkeleton label={t.loading} />;
	} else if (tasks.data.items.length === 0) {
		content =
			status === null ? (
				<ListEmpty message={t.empty}>
					<PostTaskLink />
				</ListEmpty>
			) : (
				<ListEmpty message={t.emptyForStatus(TASK_STATUS_META[status].label)}>
					<Button onClick={showAll} type="button" variant="outline">
						{t.showAll}
					</Button>
					<PostTaskLink />
				</ListEmpty>
			);
	} else {
		content = (
			<>
				<ul aria-label={t.list} className="divide-y border">
					{tasks.data.items.map((task) => (
						<TaskRow key={task.id} task={task} />
					))}
				</ul>
				<PaginationBar
					onPageChange={setPage}
					page={page}
					pageCount={getPageCount(tasks.data)}
				/>
			</>
		);
	}

	return (
		<div aria-busy={tasks.isFetching} className="space-y-4">
			<div className="w-full space-y-2 sm:w-56">
				<p className="text-xs" id={statusLabelId}>
					{t.statusFilter}
				</p>
				<Select
					items={STATUS_OPTIONS}
					onValueChange={changeStatus}
					value={status}
				>
					<SelectTrigger aria-labelledby={statusLabelId} className="w-full">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{STATUS_OPTIONS.map(({ label, value }) => (
							<SelectItem key={value ?? "all"} value={value}>
								{label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			{content}
		</div>
	);
};
