import { isApiError } from "@market-agent-web/api-client/api-error";
import type { Query } from "@tanstack/react-query";
import {
	environmentManager,
	QueryCache,
	QueryClient,
	skipToken,
} from "@tanstack/react-query";
import { toast } from "sonner";

declare module "@tanstack/react-query" {
	interface Register {
		queryMeta: {
			/** 会话变化后移除查询，等新会话确认资源归属后再请求。 */
			requiresFreshOwnership?: boolean;
			/** 为 `true` 时查询失败不弹全局 toast，由页面自己展示错误状态（如 R07 匹配数量）。 */
			skipGlobalErrorToast?: boolean;
		};
	}
}

/** 这些状态由页面自己展示（登录提示、无权限、不存在），不弹全局 toast。 */
const PAGE_HANDLED_STATUSES: ReadonlySet<number> = new Set([401, 403, 404]);

const shouldShowErrorToast = (
	error: Error,
	query: Query<unknown, unknown, unknown>
): boolean => {
	if (query.meta?.skipGlobalErrorToast === true) {
		return false;
	}
	if (isApiError(error) && PAGE_HANDLED_STATUSES.has(error.status)) {
		return false;
	}
	return true;
};

/**
 * 「Retry」直接重新执行失败的查询。不用 `queryClient.refetchQueries`：它会跳过观察者全部
 * `enabled: false` 的查询，组件用 `enabled: false` + 手动 `refetch()` 的查询失败后点 Retry 会没有反应。
 * 查询已被回收或改成 `skipToken` 时不再请求。
 */
const retryQuery = (queryClient: QueryClient, queryHash: string): void => {
	const current = queryClient.getQueryCache().get(queryHash);
	if (!current || current.options.queryFn === skipToken) {
		return;
	}
	current.fetch(undefined, { cancelRefetch: true }).catch(() => {
		// 重新请求失败时 QueryCache.onError 会再次弹出 toast，这里不重复处理。
	});
};

export const makeQueryClient = (): QueryClient => {
	const queryClient: QueryClient = new QueryClient({
		queryCache: new QueryCache({
			onError: (error, query) => {
				if (!shouldShowErrorToast(error, query)) {
					return;
				}
				// 同一个查询反复失败时替换已有 toast，不堆叠。
				toast.error(error.message, {
					id: query.queryHash,
					action: {
						label: "Retry",
						onClick: () => {
							retryQuery(queryClient, query.queryHash);
						},
					},
				});
			},
		}),
	});
	return queryClient;
};

let browserQueryClient: QueryClient | undefined;

export const getQueryClient = (): QueryClient => {
	if (environmentManager.isServer()) {
		return makeQueryClient();
	}

	browserQueryClient ??= makeQueryClient();
	return browserQueryClient;
};
