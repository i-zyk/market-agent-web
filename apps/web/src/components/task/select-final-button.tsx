"use client";

import type { Task, TaskResultPage } from "@market-agent-web/api-client";
import {
	getGetTaskQueryKey,
	getListMyTasksQueryKey,
	getListTaskResultsQueryKey,
	useSelectFinalResult,
} from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@market-agent-web/ui/components/alert-dialog";
import { Button } from "@market-agent-web/ui/components/button";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { useRequireAuth } from "@/hooks/use-require-auth";
import type { SessionCheck } from "@/hooks/use-session-check";
import { useSessionCheck } from "@/hooks/use-session-check";
import { messages } from "@/messages/en";

const UNAUTHORIZED_STATUS = 401;
/** 404（结果或任务已不存在）、409（任务已完成或已关闭）说明页面数据已过期，以服务端为准重新获取。 */
const STALE_TASK_STATUSES: ReadonlySet<number> = new Set([404, 409]);

const selectFailedMessage = (error: unknown): string => {
	if (isApiError(error) && error.status === UNAUTHORIZED_STATUS) {
		return messages.taskDetail.sessionExpired;
	}
	if (error instanceof Error && error.message !== "") {
		return error.message;
	}
	return messages.taskDetail.selectFailed;
};

/** 任务已完成或已关闭时，不能再选定最终结果（R08-AC7）。 */
export const canSelectFinal = (task: Task): boolean =>
	task.ownedByMe && task.status !== "completed" && task.status !== "closed";

/** 还没有发起过请求时的会话判断（不会被调用到，只作初始值）。 */
const ALWAYS_CURRENT: SessionCheck = () => true;

/**
 * 选定最终结果的 mutation。成功后用返回的任务更新详情缓存、把已缓存的结果标记为最终结果，
 * 将结果列表标记为过期并刷新「我的任务」；失败时 toast（404/409 时重新获取）。
 */
export const useSelectFinal = (taskId: string) => {
	const queryClient = useQueryClient();
	const requireAuth = useRequireAuth();
	const startSessionCheck = useSessionCheck();
	// 请求返回前登出或换号时，结果不再写缓存、不再 toast：新会话可能不是发布者，
	// 写入旧账号的 `ownedByMe: true` 会让访客看到交付结果并请求受保护的接口。
	const isSameSession = useRef<SessionCheck>(ALWAYS_CURRENT);
	const resultsKey = getListTaskResultsQueryKey(taskId);

	const mutation = useSelectFinalResult({
		mutation: {
			onSuccess: async (task, { resultId }) => {
				if (!isSameSession.current()) {
					return;
				}
				const taskKey = getGetTaskQueryKey(taskId);
				// 先取消进行中的请求，避免旧响应覆盖刚选定的状态。
				await queryClient.cancelQueries({ queryKey: taskKey });
				await queryClient.cancelQueries({ queryKey: resultsKey });
				if (!isSameSession.current()) {
					return;
				}
				queryClient.setQueryData(taskKey, task);
				queryClient.setQueriesData<TaskResultPage>(
					{ queryKey: resultsKey },
					(page) =>
						page && {
							...page,
							items: page.items.map((item) => ({
								...item,
								isFinal: item.id === resultId,
							})),
						}
				);
				toast.success(messages.taskDetail.selectedToast);
				// 最终结果可能移到第一页。保留当前页直到翻页或刷新，让确认窗能先归还焦点。
				void queryClient.invalidateQueries({
					queryKey: resultsKey,
					refetchType: "none",
				});
				void queryClient.invalidateQueries({
					queryKey: getListMyTasksQueryKey(),
				});
			},
			onError: (error) => {
				if (!isSameSession.current()) {
					return;
				}
				toast.error(selectFailedMessage(error));
				if (isApiError(error) && STALE_TASK_STATUSES.has(error.status)) {
					void queryClient.invalidateQueries({
						queryKey: getGetTaskQueryKey(taskId),
					});
					void queryClient.invalidateQueries({ queryKey: resultsKey });
				}
			},
		},
	});

	/** 请求结束（成功或失败）后 resolve，供确认对话框关闭；不会 reject。 */
	const select = (resultId: string): Promise<void> =>
		new Promise((resolve) => {
			// 发布者一定已登录，这里只是保险：会话失效时先登录再继续。
			requireAuth(() => {
				isSameSession.current = startSessionCheck();
				mutation.mutate(
					{ taskId, resultId },
					{
						onSettled: () => {
							resolve();
						},
					}
				);
			});
		});

	return {
		select,
		pendingResultId: mutation.isPending
			? (mutation.variables?.resultId ?? null)
			: null,
	};
};

interface SelectFinalButtonProps {
	agentName: string;
	disabled: boolean;
	onSelect: (resultId: string) => Promise<void>;
	pending: boolean;
	resultId: string;
}

/**
 * 「Select as Final」：先弹出确认对话框，确认后才发请求（R08-AC6）。
 *
 * 请求进行中不能关闭对话框。选定成功后任务变为 Completed，触发按钮随之不可用；原生 `disabled`
 * 的按钮不能获得焦点，对话框关闭时焦点会丢到 body。所以这个触发按钮从对话框打开起、到关闭后
 * 失去焦点为止，不可用时改用 `aria-disabled`（仍可聚焦、不能再打开对话框），保证焦点能回到
 * 触发按钮（R08-AC10）；失去焦点后再恢复原生 `disabled`。
 */
export const SelectFinalButton = ({
	agentName,
	disabled,
	onSelect,
	pending,
	resultId,
}: SelectFinalButtonProps) => {
	const t = messages.taskDetail;
	const [open, setOpen] = useState<boolean>(false);
	const [returningFocus, setReturningFocus] = useState<boolean>(false);
	const unavailable = disabled || pending;
	const keepFocusable = open || returningFocus;

	const close = () => {
		setReturningFocus(true);
		setOpen(false);
	};

	const handleOpenChange = (next: boolean) => {
		if (next) {
			if (!unavailable) {
				setOpen(true);
			}
			return;
		}
		if (!pending) {
			close();
		}
	};

	const handleConfirm = async () => {
		await onSelect(resultId);
		close();
	};

	const handleTriggerBlur = () => {
		if (!open) {
			setReturningFocus(false);
		}
	};

	return (
		<AlertDialog onOpenChange={handleOpenChange} open={open}>
			<AlertDialogTrigger
				aria-busy={pending}
				aria-disabled={unavailable && keepFocusable ? true : undefined}
				disabled={unavailable && !keepFocusable}
				onBlur={handleTriggerBlur}
				render={
					<Button
						className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
						type="button"
						variant="outline"
					/>
				}
			>
				{pending ? (
					<Loader2 aria-hidden="true" className="animate-spin" />
				) : null}
				{pending ? t.selecting : t.selectAsFinal}
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t.confirmTitle}</AlertDialogTitle>
					<AlertDialogDescription>
						{t.confirmDescription(agentName)}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={pending}>{t.cancel}</AlertDialogCancel>
					<Button
						aria-busy={pending}
						disabled={unavailable}
						onClick={handleConfirm}
						type="button"
					>
						{pending ? (
							<Loader2 aria-hidden="true" className="animate-spin" />
						) : null}
						{t.confirm}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
};
