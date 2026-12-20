"use client";

import type {
	AgentDetail,
	AgentDetailPage,
	AgentStatus,
	OwnedAgent,
	OwnedAgentPage,
} from "@market-agent-web/api-client";
import {
	getGetAgentQueryKey,
	getGetMyAgentQueryKey,
	getListAgentsQueryKey,
	getListMyAgentsQueryKey,
	getListUsedAgentsQueryKey,
	useUpdateAgentStatus,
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
} from "@market-agent-web/ui/components/alert-dialog";
import { Button } from "@market-agent-web/ui/components/button";
import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { useRequireAuth } from "@/hooks/use-require-auth";
import type { SessionCheck } from "@/hooks/use-session-check";
import { useSessionCheck } from "@/hooks/use-session-check";
import { messages } from "@/messages/en";

const UNAUTHORIZED_STATUS = 401;
/** 403（不再是作者）、404（已删除）说明列表已过期，以服务端为准重新获取。 */
const STALE_AGENT_STATUSES: ReadonlySet<number> = new Set([403, 404]);

/** 还没有发起过请求时的会话判断（不会被调用到，只作初始值）。 */
const ALWAYS_CURRENT: SessionCheck = () => true;

const statusFailedMessage = (error: unknown): string => {
	if (isApiError(error) && error.status === UNAUTHORIZED_STATUS) {
		return messages.userCenter.sessionExpired;
	}
	if (error instanceof Error && error.message !== "") {
		return error.message;
	}
	return messages.userCenter.agents.statusFailed;
};

/** 用接口返回的 Agent 更新已缓存的「我的 Agent」各页和「在用」各页中的同一项。 */
const writeAgentStatus = (queryClient: QueryClient, agent: OwnedAgent) => {
	queryClient.setQueriesData<OwnedAgentPage>(
		{ queryKey: getListMyAgentsQueryKey() },
		(page) =>
			page && {
				...page,
				items: page.items.map((item) => (item.id === agent.id ? agent : item)),
			}
	);
	queryClient.setQueriesData<AgentDetailPage>(
		{ queryKey: getListUsedAgentsQueryKey() },
		(page) =>
			page && {
				...page,
				items: page.items.map((item) =>
					item.id === agent.id ? { ...item, status: agent.status } : item
				),
			}
	);
	queryClient.setQueryData<AgentDetail>(
		getGetAgentQueryKey(agent.id),
		(detail) => detail && { ...detail, status: agent.status }
	);
	queryClient.setQueryData(getGetMyAgentQueryKey(agent.id), agent);
};

/** 上架 / 下架会影响的查询：我的 Agent、市场列表、在用列表、详情。 */
const agentQueryKeys = (agentId: string) => [
	getListMyAgentsQueryKey(),
	getListAgentsQueryKey(),
	getListUsedAgentsQueryKey(),
	getGetAgentQueryKey(agentId),
	getGetMyAgentQueryKey(agentId),
];

/**
 * 取消进行中的请求：它们可能是改状态之前发出的，旧响应会把状态改回去；而且还没有缓存数据的查询
 * 在重新获取时会直接复用进行中的请求，拿到的仍是旧状态（如刚下架的 Agent 还在市场里）。
 */
const cancelAgentQueries = async (
	queryClient: QueryClient,
	agentId: string
): Promise<void> => {
	await Promise.all(
		agentQueryKeys(agentId).map((queryKey) =>
			queryClient.cancelQueries({ queryKey })
		)
	);
};

/** 市场列表、详情等都以服务端为准重新获取：下架后不再出现在市场，重新上架后再出现（R09-AC4）。 */
const invalidateAgentQueries = (queryClient: QueryClient, agentId: string) => {
	for (const queryKey of agentQueryKeys(agentId)) {
		void queryClient.invalidateQueries({ queryKey });
	}
};

/**
 * 上架 / 下架的 mutation。成功后写入返回的状态并让相关列表重新获取；失败时 toast，
 * 列表保持原状（R09-AC7）。请求返回前登出或换号时，不再写缓存、不再 toast。
 */
const useAgentStatusMutation = () => {
	const queryClient = useQueryClient();
	const requireAuth = useRequireAuth();
	const startSessionCheck = useSessionCheck();
	const isSameSession = useRef<SessionCheck>(ALWAYS_CURRENT);

	const mutation = useUpdateAgentStatus({
		mutation: {
			onSuccess: async (agent) => {
				if (!isSameSession.current()) {
					return;
				}
				// 先取消再写入：取消会把查询恢复成请求发出前的状态，放在写入之后会撤销写入。
				await cancelAgentQueries(queryClient, agent.id);
				if (!isSameSession.current()) {
					return;
				}
				writeAgentStatus(queryClient, agent);
				const t = messages.userCenter.agents;
				toast.success(
					agent.status === "listed"
						? t.relistedToast(agent.name)
						: t.unlistedToast(agent.name)
				);
				invalidateAgentQueries(queryClient, agent.id);
			},
			onError: async (error, { agentId }) => {
				if (!isSameSession.current()) {
					return;
				}
				toast.error(statusFailedMessage(error));
				if (!(isApiError(error) && STALE_AGENT_STATUSES.has(error.status))) {
					return;
				}
				await cancelAgentQueries(queryClient, agentId);
				if (isSameSession.current()) {
					invalidateAgentQueries(queryClient, agentId);
				}
			},
		},
	});

	/** 请求结束（成功或失败）后 resolve，供确认对话框关闭；不会 reject。 */
	const update = (agentId: string, status: AgentStatus): Promise<void> =>
		new Promise((resolve) => {
			// 「我的」页面一定已登录，这里只是保险：会话失效时先登录再继续。
			requireAuth(() => {
				isSameSession.current = startSessionCheck();
				mutation.mutate(
					{ agentId, data: { status } },
					{
						onSettled: () => {
							resolve();
						},
					}
				);
			});
		});

	return { update, pending: mutation.isPending };
};

/**
 * 「Unlist」/「Relist」（R09-AC3、R09-AC4）。下架先弹确认，重新上架直接执行。
 *
 * 两种状态共用同一个按钮元素：下架成功后按钮原地变成「Relist」，对话框关闭时焦点能回到它
 * （`finalFocus`）。请求进行中用 `aria-disabled` 而不是原生 `disabled`：原生禁用会让
 * 正在聚焦的按钮失去焦点，键盘用户会被甩回页面开头（R09-AC8）。
 */
export const AgentStatusToggle = ({ agent }: { agent: OwnedAgent }) => {
	const t = messages.userCenter.agents;
	const { update, pending } = useAgentStatusMutation();
	const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const isListed = agent.status === "listed";

	const handleClick = async () => {
		if (pending) {
			return;
		}
		if (isListed) {
			setConfirmOpen(true);
			return;
		}
		await update(agent.id, "listed");
	};

	const handleOpenChange = (next: boolean) => {
		// 请求进行中不能关闭对话框。
		if (!(next || pending)) {
			setConfirmOpen(false);
		}
	};

	const confirmUnlist = async () => {
		if (pending) {
			return;
		}
		await update(agent.id, "unlisted");
		setConfirmOpen(false);
	};

	return (
		<>
			<Button
				aria-busy={pending}
				aria-disabled={pending ? true : undefined}
				aria-label={
					isListed ? t.unlistLabel(agent.name) : t.relistLabel(agent.name)
				}
				className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
				onClick={handleClick}
				ref={buttonRef}
				size="sm"
				type="button"
				variant={isListed ? "outline" : "default"}
			>
				{pending ? (
					<Loader2 aria-hidden="true" className="animate-spin" />
				) : null}
				{isListed ? t.unlist : t.relist}
			</Button>
			<AlertDialog onOpenChange={handleOpenChange} open={confirmOpen}>
				<AlertDialogContent finalFocus={buttonRef}>
					<AlertDialogHeader>
						<AlertDialogTitle className="min-w-0 wrap-anywhere">
							{t.unlistTitle(agent.name)}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t.unlistDescription}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t.cancel}</AlertDialogCancel>
						<Button
							aria-busy={pending}
							disabled={pending}
							onClick={confirmUnlist}
							type="button"
							variant="destructive"
						>
							{pending ? (
								<Loader2 aria-hidden="true" className="animate-spin" />
							) : null}
							{t.unlist}
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
};
