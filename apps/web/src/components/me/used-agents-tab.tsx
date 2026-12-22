"use client";

import type {
	AgentDetail,
	AgentDetailPage,
} from "@market-agent-web/api-client";
import {
	getGetAgentQueryKey,
	getListUsedAgentsQueryKey,
	useListUsedAgents,
	useRemoveUsedAgent,
} from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Badge } from "@market-agent-web/ui/components/badge";
import { Button, buttonVariants } from "@market-agent-web/ui/components/button";
import { cn } from "@market-agent-web/ui/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode, RefObject } from "react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AgentCard } from "@/components/agent/agent-card";
import {
	AgentCardSkeleton,
	MARKET_GRID_CLASSES,
} from "@/components/agent/agent-card-skeleton";
import { PaginationBar } from "@/components/pagination-bar";
import { useRequireAuth } from "@/hooks/use-require-auth";
import type { SessionCheck } from "@/hooks/use-session-check";
import { useSessionCheck } from "@/hooks/use-session-check";
import { keepPreviousPage } from "@/lib/keep-previous-page";
import { messages } from "@/messages/en";

import { ListEmpty, ListLoadError } from "./list-states";
import { getPageCount, usePageClamp } from "./use-list-page";

export const USED_AGENTS_PAGE_SIZE = 20;
const SKELETON_KEYS = [1, 2, 3, 4];
const UNAUTHORIZED_STATUS = 401;

/** 还没有发起过请求时的会话判断（不会被调用到，只作初始值）。 */
const ALWAYS_CURRENT: SessionCheck = () => true;

const removeFailedMessage = (error: unknown): string => {
	if (isApiError(error) && error.status === UNAUTHORIZED_STATUS) {
		return messages.userCenter.sessionExpired;
	}
	if (error instanceof Error && error.message !== "") {
		return error.message;
	}
	return messages.userCenter.inUse.removeFailed;
};

const UsedAgentsSkeleton = () => (
	<div>
		<p className="sr-only" role="status">
			{messages.userCenter.inUse.loading}
		</p>
		<div className={MARKET_GRID_CLASSES}>
			{SKELETON_KEYS.map((key) => (
				<AgentCardSkeleton key={key} />
			))}
		</div>
	</div>
);

interface RemoveButtonProps {
	agent: AgentDetail;
	/** 移除成功、按钮即将随列表项卸载时调用，用来把焦点移到列表上。 */
	onRemoved: (hadFocus: boolean) => void;
}

/**
 * 「Remove」（R09-AC5）：不需要确认，可以在市场重新添加。成功后从已缓存的在用列表里去掉这一项、
 * 把详情的 `usedByMe` 改回 false，再以服务端为准重新获取；失败时 toast，列表不变（R09-AC7）。
 * 成功、失败的处理写在 `useRemoveUsedAgent` 的选项里，列表项卸载后仍会执行。
 */
const RemoveUsedAgentButton = ({ agent, onRemoved }: RemoveButtonProps) => {
	const t = messages.userCenter.inUse;
	const queryClient = useQueryClient();
	const requireAuth = useRequireAuth();
	const startSessionCheck = useSessionCheck();
	const isSameSession = useRef<SessionCheck>(ALWAYS_CURRENT);
	const buttonRef = useRef<HTMLButtonElement>(null);

	const mutation = useRemoveUsedAgent({
		mutation: {
			onSuccess: async () => {
				if (!isSameSession.current()) {
					return;
				}
				const listKey = getListUsedAgentsQueryKey();
				const detailKey = getGetAgentQueryKey(agent.id);
				// 先取消进行中的请求，避免旧响应把刚移除的 Agent 加回来。
				await queryClient.cancelQueries({ queryKey: listKey });
				await queryClient.cancelQueries({ queryKey: detailKey });
				if (!isSameSession.current()) {
					return;
				}
				const hadFocus = buttonRef.current === document.activeElement;
				queryClient.setQueriesData<AgentDetailPage>(
					{ queryKey: listKey },
					(page) => {
						if (!page?.items.some(({ id }) => id === agent.id)) {
							return page;
						}
						return {
							...page,
							items: page.items.filter(({ id }) => id !== agent.id),
							total: Math.max(0, page.total - 1),
						};
					}
				);
				queryClient.setQueryData<AgentDetail>(
					detailKey,
					(detail) => detail && { ...detail, usedByMe: false }
				);
				onRemoved(hadFocus);
				toast.success(t.removedToast(agent.name));
				void queryClient.invalidateQueries({ queryKey: listKey });
				void queryClient.invalidateQueries({ queryKey: detailKey });
			},
			onError: (error) => {
				if (!isSameSession.current()) {
					return;
				}
				toast.error(removeFailedMessage(error));
			},
		},
	});

	const remove = () => {
		if (mutation.isPending) {
			return;
		}
		requireAuth(() => {
			isSameSession.current = startSessionCheck();
			mutation.mutate({ agentId: agent.id });
		});
	};

	// 请求进行中用 `aria-disabled`：原生 `disabled` 会让正在聚焦的按钮失去焦点。
	return (
		<Button
			aria-busy={mutation.isPending}
			aria-disabled={mutation.isPending ? true : undefined}
			aria-label={t.removeLabel(agent.name)}
			className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
			onClick={remove}
			ref={buttonRef}
			size="sm"
			type="button"
			variant="outline"
		>
			{mutation.isPending ? (
				<Loader2 aria-hidden="true" className="animate-spin" />
			) : null}
			{t.remove}
		</Button>
	);
};

interface UsedAgentItemProps {
	agent: AgentDetail;
	onRemoved: (hadFocus: boolean) => void;
}

const UsedAgentItem = ({ agent, onRemoved }: UsedAgentItemProps) => {
	const t = messages.userCenter.inUse;
	const isUnlisted = agent.status === "unlisted";
	return (
		<li className="flex min-w-0 flex-col gap-2">
			<AgentCard agent={agent} />
			<div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
				{isUnlisted ? <Badge variant="outline">{t.unlisted}</Badge> : null}
				<div className="ml-auto">
					<RemoveUsedAgentButton agent={agent} onRemoved={onRemoved} />
				</div>
			</div>
		</li>
	);
};

/** Agents in Use（R09-AC5）：通过 USE FREE 添加的 Agent，包括之后被下架的。 */
export const UsedAgentsTab = () => {
	const t = messages.userCenter.inUse;
	const [page, setPage] = useState<number>(1);
	const containerRef: RefObject<HTMLDivElement | null> = useRef(null);
	const agents = useListUsedAgents(
		{ page, pageSize: USED_AGENTS_PAGE_SIZE },
		{
			query: {
				placeholderData: keepPreviousPage(getListUsedAgentsQueryKey()[0]),
			},
		}
	);
	const isClampingPage = usePageClamp({
		data: agents.data,
		isPlaceholderData: agents.isPlaceholderData,
		page,
		setPage,
	});

	/**
	 * 移除后按钮随列表项卸载，焦点移到一直挂载的列表容器上（最后一项被移除时列表会换成空状态），
	 * 避免键盘用户被甩回页面开头。
	 */
	const handleRemoved = (hadFocus: boolean) => {
		if (hadFocus) {
			containerRef.current?.focus();
		}
	};

	let content: ReactNode;
	if (agents.isError && !agents.data) {
		content = (
			<ListLoadError
				message={t.loadFailed}
				onRetry={agents.refetch}
				retrying={agents.isFetching}
			/>
		);
	} else if (!agents.data || isClampingPage) {
		content = <UsedAgentsSkeleton />;
	} else if (agents.data.items.length === 0) {
		content = (
			<ListEmpty message={t.empty}>
				<Link
					className={cn(buttonVariants({ variant: "default" }))}
					href="/agents"
				>
					{t.browse}
				</Link>
			</ListEmpty>
		);
	} else {
		content = (
			<>
				<ul aria-label={t.list} className={MARKET_GRID_CLASSES}>
					{agents.data.items.map((agent) => (
						<UsedAgentItem
							agent={agent}
							key={agent.id}
							onRemoved={handleRemoved}
						/>
					))}
				</ul>
				<PaginationBar
					onPageChange={setPage}
					page={page}
					pageCount={getPageCount(agents.data)}
				/>
			</>
		);
	}

	return (
		<div
			aria-busy={agents.isFetching}
			className="space-y-4 outline-none"
			ref={containerRef}
			tabIndex={-1}
		>
			{content}
		</div>
	);
};
