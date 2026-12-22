"use client";

import type {
	AgentInput,
	Category,
	OwnedAgent,
} from "@market-agent-web/api-client";
import {
	useGetMyAgent,
	useListCategories,
	useUpdateAgent,
} from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Button } from "@market-agent-web/ui/components/button";
import { Empty } from "@market-agent-web/ui/components/empty";
import { Skeleton } from "@market-agent-web/ui/components/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ForbiddenState } from "@/components/forbidden-state";
import { NotFoundState } from "@/components/not-found-state";
import { useSessionCheck } from "@/hooks/use-session-check";
import type { AgentFormValues } from "@/lib/validation/agent-schema";
import { messages } from "@/messages/en";

import { AgentForm } from "./agent-form";
import { refreshAgentCaches } from "./create-agent-page";

const UNAUTHORIZED_STATUS = 401;
const FORBIDDEN_STATUS = 403;
const NOT_FOUND_STATUS = 404;
const MAX_QUERY_RETRIES = 3;
/** 这些结果是确定的，不重试。 */
const FINAL_STATUSES: ReadonlySet<number> = new Set([
	UNAUTHORIZED_STATUS,
	FORBIDDEN_STATUS,
	NOT_FOUND_STATUS,
]);

const hasStatus = (error: unknown, status: number): boolean =>
	isApiError(error) && error.status === status;

const shouldRetry = (failureCount: number, error: unknown): boolean =>
	!(isApiError(error) && FINAL_STATUSES.has(error.status)) &&
	failureCount < MAX_QUERY_RETRIES;

interface EditValues {
	/** 原分类或部分原 Tag 已不在当前分类数据里，已剔除。 */
	pruned: boolean;
	values: AgentFormValues;
}

/**
 * 用当前值预填表单（包括接口地址）。平台调整过分类时，剔除不再属于所选分类的 Tag
 * （原分类不存在时分类也清空），并提示作者重新选择。
 */
const toEditValues = (
	agent: OwnedAgent,
	categories: readonly Category[]
): EditValues => {
	const category = categories.find(({ id }) => id === agent.category.id);
	const allowed = new Set(category?.tags.map(({ id }) => id));
	const tagIds = agent.tags.map(({ id }) => id).filter((id) => allowed.has(id));
	return {
		pruned: tagIds.length !== agent.tags.length,
		values: {
			name: agent.name,
			categoryId: category ? category.id : "",
			tagIds,
			description: agent.description,
			authorDescription: agent.authorDescription,
			endpoint: agent.endpoint,
			payoutAddress: agent.payoutAddress,
			isFree: agent.isFree,
		},
	};
};

const EditSkeleton = () => (
	<div className="space-y-6">
		<span className="sr-only" role="status">
			{messages.agentForm.loading}
		</span>
		{["name", "category", "tags", "description"].map((key) => (
			<div aria-hidden="true" className="space-y-2" key={key}>
				<Skeleton className="h-3 w-24" />
				<Skeleton className="h-8 w-full" />
			</div>
		))}
	</div>
);

const PageHeader = () => (
	<header className="space-y-2">
		<h1 className="text-2xl font-semibold tracking-tight">
			{messages.pages.editAgent}
		</h1>
		<p className="text-muted-foreground text-sm">
			{messages.agentForm.editDescription}
		</p>
	</header>
);

/**
 * 编辑 Agent：通过 `GET /me/agents/{id}` 取含接口地址的数据，只有作者本人能拿到。
 * 403 显示无权限说明（不渲染表单和接口地址），404 显示 404。
 */
export const EditAgentPage = ({ agentId }: { agentId: string }) => {
	const router = useRouter();
	const queryClient = useQueryClient();
	const agent = useGetMyAgent(agentId, { query: { retry: shouldRetry } });
	const categories = useListCategories();
	const updateAgent = useUpdateAgent();
	const startSessionCheck = useSessionCheck();

	if (hasStatus(agent.error, NOT_FOUND_STATUS)) {
		return <NotFoundState />;
	}
	if (hasStatus(agent.error, FORBIDDEN_STATUS)) {
		return (
			<ForbiddenState
				backHref={`/agents/${agentId}`}
				backLabel={messages.agentForm.viewAgent}
				description={messages.agentForm.forbiddenDescription}
				title={messages.agentForm.forbiddenTitle}
			/>
		);
	}

	const submit = async (values: AgentInput): Promise<boolean> => {
		const isSameSession = startSessionCheck();
		const saved = await updateAgent.mutateAsync({ agentId, data: values });
		// 请求期间换了账号：不把含接口地址的数据写进缓存（新账号不是作者），也不跳转。
		if (!isSameSession()) {
			return false;
		}
		await refreshAgentCaches(queryClient, saved);
		toast.success(messages.agentForm.saved);
		router.push(`/agents/${saved.id}`);
		return true;
	};

	let content: React.ReactNode = <EditSkeleton />;
	if (hasStatus(agent.error, UNAUTHORIZED_STATUS)) {
		content = (
			<Empty className="border">
				<p role="alert">{messages.agentForm.sessionExpired}</p>
			</Empty>
		);
	} else if (agent.data && categories.data) {
		const { pruned, values } = toEditValues(agent.data, categories.data);
		content = (
			<AgentForm
				categories={categories.data}
				defaultValues={values}
				key={agent.data.id}
				mode="edit"
				onSubmit={submit}
				tagNotice={pruned ? messages.agentForm.staleTags : undefined}
			/>
		);
	} else if (agent.isError || categories.isError) {
		const retry = async () => {
			await Promise.all([
				agent.isError ? agent.refetch() : null,
				categories.isError ? categories.refetch() : null,
			]);
		};
		content = (
			<Empty className="border">
				<p role="alert">{messages.agentForm.loadFailed}</p>
				<Button
					disabled={agent.isFetching || categories.isFetching}
					onClick={retry}
					type="button"
					variant="outline"
				>
					{messages.agentForm.retry}
				</Button>
			</Empty>
		);
	}

	return (
		<section className="mx-auto w-full max-w-3xl min-w-0 space-y-6 py-6 sm:py-8">
			<PageHeader />
			{content}
		</section>
	);
};
