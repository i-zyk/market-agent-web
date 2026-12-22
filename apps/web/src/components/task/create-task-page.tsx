"use client";

import type { TaskInput } from "@market-agent-web/api-client";
import {
	getGetTaskQueryKey,
	getListMyTasksQueryKey,
	useCreateTask,
	useListCategories,
} from "@market-agent-web/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { useSessionCheck } from "@/hooks/use-session-check";
import { messages } from "@/messages/en";

import { RepostTaskForm } from "./repost-task-form";
import { TaskForm } from "./task-form";

/** 发布任务：成功后写入详情缓存、刷新「我的任务」，跳转到新任务的详情页。 */
export const CreateTaskPage = () => {
	const router = useRouter();
	const fromTask = useSearchParams().get("fromTask");
	const queryClient = useQueryClient();
	const categories = useListCategories();
	const createTask = useCreateTask();
	const startSessionCheck = useSessionCheck();

	const submit = async (values: TaskInput): Promise<boolean> => {
		const isSameSession = startSessionCheck();
		const task = await createTask.mutateAsync({ data: values });
		// 请求期间换了账号：结果属于上一个账号，不写缓存、不跳转。
		if (!isSameSession()) {
			return false;
		}
		queryClient.setQueryData(getGetTaskQueryKey(task.id), task);
		await queryClient.invalidateQueries({
			queryKey: getListMyTasksQueryKey(),
		});
		toast.success(messages.taskForm.created);
		router.push(`/tasks/${task.id}`);
		return true;
	};
	const retryCategories = async () => {
		await categories.refetch();
	};
	const formProps = {
		categories: categories.data,
		categoriesFailed: categories.isError,
		onRetryCategories: retryCategories,
		onSubmit: submit,
		retryingCategories: categories.isFetching,
	};

	return (
		<section className="mx-auto w-full max-w-3xl min-w-0 space-y-6 py-6 sm:py-8">
			<header className="space-y-2">
				<h1 className="text-2xl font-semibold tracking-tight">
					{messages.pages.newTask}
				</h1>
				<p className="text-muted-foreground text-sm">
					{fromTask === null
						? messages.taskForm.createDescription
						: messages.taskForm.repost.description}
				</p>
			</header>
			{fromTask === null ? (
				<TaskForm {...formProps} />
			) : (
				<RepostTaskForm {...formProps} key={fromTask} taskId={fromTask} />
			)}
		</section>
	);
};
