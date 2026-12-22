"use client";

import type { AgentInput, OwnedAgent } from "@market-agent-web/api-client";
import {
	getGetAgentQueryKey,
	getGetMyAgentQueryKey,
	getListAgentsQueryKey,
	getListMyAgentsQueryKey,
	useCreateAgent,
	useListCategories,
} from "@market-agent-web/api-client";
import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useSessionCheck } from "@/hooks/use-session-check";
import { useAuth } from "@/lib/auth/auth-context";
import type { AgentFormValues } from "@/lib/validation/agent-schema";
import { messages } from "@/messages/en";

import { AgentForm } from "./agent-form";

/**
 * 保存成功后刷新相关缓存：详情直接写入最新数据（跳转后立即显示新内容），
 * 市场列表与「我的 Agent」列表标记为过期。上传和编辑共用。
 */
export const refreshAgentCaches = async (
	queryClient: QueryClient,
	agent: OwnedAgent
): Promise<void> => {
	const { endpoint: _endpoint, ...detail } = agent;
	queryClient.setQueryData(getGetAgentQueryKey(agent.id), detail);
	queryClient.setQueryData(getGetMyAgentQueryKey(agent.id), agent);
	await Promise.all([
		queryClient.invalidateQueries({ queryKey: getListAgentsQueryKey() }),
		queryClient.invalidateQueries({ queryKey: getListMyAgentsQueryKey() }),
	]);
};

const emptyValues = (payoutAddress: string): AgentFormValues => ({
	name: "",
	categoryId: "",
	tagIds: [],
	description: "",
	authorDescription: "",
	endpoint: "",
	payoutAddress,
	isFree: false,
});

/** 上传 Agent：收款地址默认是登录钱包地址，是否免费默认关闭；成功后直接上架并跳转详情页。 */
export const CreateAgentPage = () => {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { user } = useAuth();
	const walletAddress = user?.walletAddress ?? null;
	const categories = useListCategories();
	const createAgent = useCreateAgent();
	const startSessionCheck = useSessionCheck();

	const submit = async (values: AgentInput): Promise<boolean> => {
		const isSameSession = startSessionCheck();
		const agent = await createAgent.mutateAsync({ data: values });
		// 请求期间换了账号：结果属于上一个账号，不写缓存、不跳转。
		if (!isSameSession()) {
			return false;
		}
		await refreshAgentCaches(queryClient, agent);
		toast.success(messages.agentForm.created);
		router.push(`/agents/${agent.id}`);
		return true;
	};
	const retryCategories = async () => {
		await categories.refetch();
	};

	return (
		<section className="mx-auto w-full max-w-3xl min-w-0 space-y-6 py-6 sm:py-8">
			<header className="space-y-2">
				<h1 className="text-2xl font-semibold tracking-tight">
					{messages.pages.newAgent}
				</h1>
				<p className="text-muted-foreground text-sm">
					{messages.agentForm.createDescription}
				</p>
			</header>
			<AgentForm
				categories={categories.data}
				categoriesFailed={categories.isError}
				defaultValues={emptyValues(walletAddress ?? "")}
				mode="create"
				onRetryCategories={retryCategories}
				onSubmit={submit}
				payoutAddressFallback={walletAddress}
				retryingCategories={categories.isFetching}
			/>
		</section>
	);
};
