"use client";

import {
	getGetAgentQueryKey,
	getListUsedAgentsQueryKey,
	useAddUsedAgent,
} from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Button } from "@market-agent-web/ui/components/button";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";

import { useRequireAuth } from "@/hooks/use-require-auth";
import { useAuth } from "@/lib/auth/auth-context";
import { getSessionAccount } from "@/lib/auth/session-account";
import { messages } from "@/messages/en";

const UNAUTHORIZED_STATUS = 401;
/** 409（已下架或不是免费）、404（已删除）说明详情已过期，需要重新获取。 */
const STALE_DETAIL_STATUSES: ReadonlySet<number> = new Set([404, 409]);

const addFailedMessage = (error: unknown): string => {
	if (isApiError(error) && error.status === UNAUTHORIZED_STATUS) {
		return messages.agentDetail.sessionExpired;
	}
	if (error instanceof Error && error.message !== "") {
		return error.message;
	}
	return messages.agentDetail.addFailed;
};

/**
 * USE FREE 的点击逻辑：未登录先登录，登录完成后自动添加；请求中或已添加时不重复发请求。
 *
 * 在详情视图（而不是按钮）里调用：登录后 `ApiAuthBridge` 会重置查询，详情短暂回到骨架、
 * 按钮被卸载，放在一直挂载的详情视图里，待执行的登录动作和请求中状态都不会丢失。
 * 成功、失败的处理写在 `useAddUsedAgent` 的选项里，组件卸载后仍会执行。
 */
export const useAddFreeAgent = (agentId: string) => {
	const queryClient = useQueryClient();
	const requireAuth = useRequireAuth();
	const { authenticated, user } = useAuth();
	const account = authenticated ? (user?.id ?? null) : null;
	const inFlight = useRef<boolean>(false);
	const pendingAdd = useRef<boolean>(false);
	const submittedAccount = useRef<string | null>(null);

	/**
	 * 请求返回前账号已变化（登出或换号）时，结果不属于当前会话：`ApiAuthBridge` 会清空
	 * mutation 缓存，但不会取消进行中的请求，这里不再写缓存、不再 toast，避免访客看到「Added」。
	 */
	const isSubmittingSession = (): boolean =>
		submittedAccount.current !== null &&
		submittedAccount.current === getSessionAccount();

	const { isPending, mutate } = useAddUsedAgent({
		mutation: {
			onSuccess: async (_data, variables) => {
				if (!isSubmittingSession()) {
					return;
				}
				const detailKey = getGetAgentQueryKey(variables.agentId);
				// 先取消进行中的详情请求（如登录后的重新获取），避免旧响应把 usedByMe 改回 false。
				await queryClient.cancelQueries({ queryKey: detailKey });
				if (!isSubmittingSession()) {
					return;
				}
				queryClient.setQueryData(detailKey, (previous) =>
					previous ? { ...previous, usedByMe: true } : previous
				);
				toast.success(messages.agentDetail.addedToast);
				void queryClient.invalidateQueries({ queryKey: detailKey });
				void queryClient.invalidateQueries({
					queryKey: getListUsedAgentsQueryKey(),
				});
			},
			onError: (error, variables) => {
				if (!isSubmittingSession()) {
					return;
				}
				toast.error(addFailedMessage(error));
				if (isApiError(error) && STALE_DETAIL_STATUSES.has(error.status)) {
					void queryClient.invalidateQueries({
						queryKey: getGetAgentQueryKey(variables.agentId),
					});
				}
			},
			onSettled: () => {
				inFlight.current = false;
			},
		},
	});

	const submit = useCallback(
		(sessionAccount: string) => {
			pendingAdd.current = false;
			if (inFlight.current) {
				return;
			}
			inFlight.current = true;
			submittedAccount.current = sessionAccount;
			mutate({ agentId });
		},
		[agentId, mutate]
	);

	useEffect(() => {
		if (
			pendingAdd.current &&
			account !== null &&
			account === getSessionAccount()
		) {
			submit(account);
		}
	}, [account, submit]);

	const add = () => {
		requireAuth(() => {
			const sessionAccount = getSessionAccount();
			// 登录完成回调可能先执行。等 ApiAuthBridge 写入新账号后再发请求。
			if (sessionAccount === null) {
				pendingAdd.current = true;
				return;
			}
			submit(sessionAccount);
		});
	};

	return { add, isAdding: isPending };
};

interface UseFreeButtonProps {
	added: boolean;
	adding: boolean;
	onAdd: () => void;
}

export const UseFreeButton = ({ added, adding, onAdd }: UseFreeButtonProps) => {
	const t = messages.agentDetail;
	if (added) {
		return (
			<Button disabled type="button" variant="secondary">
				<Check aria-hidden="true" />
				{t.added}
			</Button>
		);
	}
	return (
		<Button aria-busy={adding} disabled={adding} onClick={onAdd} type="button">
			{adding ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
			{t.useFree}
		</Button>
	);
};
