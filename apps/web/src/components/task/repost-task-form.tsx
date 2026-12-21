"use client";

import type { Category, Task } from "@market-agent-web/api-client";
import { useGetTask } from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Button, buttonVariants } from "@market-agent-web/ui/components/button";
import { Empty } from "@market-agent-web/ui/components/empty";
import { cn } from "@market-agent-web/ui/lib/utils";
import Link from "next/link";
import { useState } from "react";

import { getLocalToday } from "@/lib/date";
import { isUuid } from "@/lib/uuid";
import type { TaskFormValues } from "@/lib/validation/task-schema";
import { messages } from "@/messages/en";

import type { TaskFormProps } from "./task-form";
import { TaskForm } from "./task-form";

const t = messages.taskForm.repost;
const UNAVAILABLE_STATUSES: ReadonlySet<number> = new Set([401, 403, 404]);
const MAX_SOURCE_RETRIES = 3;

const isSourceUnavailable = (error: unknown): boolean =>
	isApiError(error) && UNAVAILABLE_STATUSES.has(error.status);

const shouldRetry = (failureCount: number, error: unknown): boolean =>
	!isSourceUnavailable(error) && failureCount < MAX_SOURCE_RETRIES;

const toDraft = (task: Task, categories: readonly Category[]) => {
	const category = categories.find(({ id }) => id === task.category.id);
	const allowedTags = new Set(category?.tags.map(({ id }) => id));
	const tagIds = task.tags
		.map(({ id }) => id)
		.filter((id) => allowedTags.has(id));
	const expired = task.deadline !== null && task.deadline < getLocalToday();
	const values: TaskFormValues = {
		title: task.title,
		categoryId: category?.id ?? "",
		tagIds,
		description: task.description,
		budget: task.budget,
		deadline: expired ? "" : (task.deadline ?? ""),
	};
	return {
		values,
		expired,
		optionsChanged: !category || tagIds.length !== task.tags.length,
	};
};

interface PrefilledTaskFormProps
	extends Omit<TaskFormProps, "categories" | "defaultValues"> {
	categories: readonly Category[];
	task: Task;
}

const PrefilledTaskForm = ({
	task,
	categories,
	...formProps
}: PrefilledTaskFormProps) => {
	// 用进入表单时的数据初始化；后台重新获取原任务或分类时保留用户调整。
	const [draft] = useState(() => toDraft(task, categories));
	return (
		<>
			{draft.optionsChanged ? (
				<p className="text-muted-foreground text-sm">{t.reviewTags}</p>
			) : null}
			{draft.expired ? (
				<p className="text-muted-foreground text-sm">{t.expiredDeadline}</p>
			) : null}
			<TaskForm
				{...formProps}
				categories={categories}
				defaultValues={draft.values}
			/>
		</>
	);
};

interface RepostTaskFormProps extends Omit<TaskFormProps, "defaultValues"> {
	taskId: string;
}

export const RepostTaskForm = ({
	taskId,
	...formProps
}: RepostTaskFormProps) => {
	const validId = isUuid(taskId);
	const source = useGetTask(taskId, {
		query: {
			enabled: validId,
			meta: { skipGlobalErrorToast: true },
			retry: shouldRetry,
		},
	});
	const {
		categories,
		categoriesFailed,
		onRetryCategories,
		retryingCategories,
	} = formProps;

	if (
		!validId ||
		isSourceUnavailable(source.error) ||
		source.data?.ownedByMe === false
	) {
		return (
			<Empty className="border">
				<p role="alert">{t.unavailable}</p>
				<Link
					className={cn(buttonVariants({ variant: "outline" }))}
					href="/tasks/new"
				>
					{t.startBlank}
				</Link>
			</Empty>
		);
	}
	if (source.data && categories) {
		return (
			<PrefilledTaskForm
				{...formProps}
				categories={categories}
				task={source.data}
			/>
		);
	}
	if (source.isError || categoriesFailed) {
		const retry = async () => {
			await Promise.all([
				source.isError ? source.refetch() : undefined,
				categoriesFailed ? onRetryCategories?.() : undefined,
			]);
		};
		return (
			<Empty className="border">
				<p role="alert">{t.loadFailed}</p>
				<Button
					disabled={source.isFetching || retryingCategories}
					onClick={retry}
					type="button"
					variant="outline"
				>
					{messages.taskDetail.retry}
				</Button>
			</Empty>
		);
	}
	return (
		<p className="text-muted-foreground text-sm" role="status">
			{t.loading}
		</p>
	);
};
