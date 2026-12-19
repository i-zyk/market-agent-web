"use client";

import type { AgentDetail } from "@market-agent-web/api-client";
import { AgentStatus, useGetAgent } from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import { Badge } from "@market-agent-web/ui/components/badge";
import { Button, buttonVariants } from "@market-agent-web/ui/components/button";
import { Empty } from "@market-agent-web/ui/components/empty";
import { Pencil } from "lucide-react";
import Link from "next/link";

import { CopyButton } from "@/components/copy-button";
import { NotFoundState } from "@/components/not-found-state";
import { useAuth } from "@/lib/auth/auth-context";
import { formatDate } from "@/lib/format";
import { messages } from "@/messages/en";

import { AgentDetailSkeleton } from "./agent-detail-skeleton";
import { UseFreeButton, useAddFreeAgent } from "./use-free-button";

const NOT_FOUND_STATUS = 404;
const MAX_QUERY_RETRIES = 3;

const isNotFoundError = (error: unknown): boolean =>
	isApiError(error) && error.status === NOT_FOUND_STATUS;

/** 404 是确定的结果，不重试，立刻显示 404 页面；其他错误按 TanStack Query 默认重试 3 次。 */
const shouldRetry = (failureCount: number, error: unknown): boolean =>
	!isNotFoundError(error) && failureCount < MAX_QUERY_RETRIES;

const SECTION_CLASSES = "min-w-0 space-y-3 border p-4";
const SECTION_HEADING_CLASSES = "text-base font-semibold";

interface AgentContentProps {
	adding: boolean;
	agent: AgentDetail;
	onAdd: () => void;
}

const AgentContent = ({ adding, agent, onAdd }: AgentContentProps) => {
	const isUnlisted = agent.status === AgentStatus.unlisted;
	// 已下架的 Agent 后端不允许添加（409），作者看自己已下架的免费 Agent 时不显示 USE FREE。
	const showUseFree = agent.isFree && (agent.usedByMe || !isUnlisted);
	// Edit 入口只给作者本人；后端只在作者本人请求时返回 ownedByMe=true。
	const hasActions = showUseFree || agent.ownedByMe;
	const t = messages.agentDetail;

	return (
		<article className="min-w-0 space-y-6 py-6 sm:py-8">
			<title>{t.documentTitle(agent.name)}</title>
			<header className="min-w-0 space-y-3">
				<h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
					{agent.name}
				</h1>
				<div className="flex flex-wrap items-center gap-2">
					<Badge variant={agent.isFree ? "secondary" : "outline"}>
						{agent.isFree ? t.free : t.paid}
					</Badge>
					{isUnlisted ? (
						<Badge variant="destructive">{t.unlisted}</Badge>
					) : null}
				</div>
				{isUnlisted ? (
					<p className="text-muted-foreground text-sm">{t.unlistedHint}</p>
				) : null}
				{hasActions ? (
					<div className="flex flex-wrap gap-2">
						{showUseFree ? (
							<UseFreeButton
								added={agent.usedByMe}
								adding={adding}
								onAdd={onAdd}
							/>
						) : null}
						{agent.ownedByMe ? (
							<Link
								className={buttonVariants({ variant: "outline" })}
								href={`/agents/${agent.id}/edit`}
							>
								<Pencil aria-hidden="true" />
								{t.edit}
							</Link>
						) : null}
					</div>
				) : null}
				<dl className="text-muted-foreground grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
					<dt>{t.category}</dt>
					<dd className="text-foreground break-words">{agent.category.name}</dd>
					<dt>{t.listedOn}</dt>
					<dd className="text-foreground">
						<time dateTime={agent.listedAt}>{formatDate(agent.listedAt)}</time>
					</dd>
				</dl>
			</header>
			<div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<div className="min-w-0 space-y-6">
					<section
						aria-labelledby="agent-description"
						className={SECTION_CLASSES}
					>
						<h2 className={SECTION_HEADING_CLASSES} id="agent-description">
							{t.description}
						</h2>
						<p className="text-sm/6 break-words whitespace-pre-line">
							{agent.description}
						</p>
					</section>
					<section aria-labelledby="agent-tags" className={SECTION_CLASSES}>
						<h2 className={SECTION_HEADING_CLASSES} id="agent-tags">
							{t.tags}
						</h2>
						{agent.tags.length > 0 ? (
							<ul className="flex flex-wrap gap-1">
								{agent.tags.map((tag) => (
									<li className="max-w-full min-w-0" key={tag.id}>
										<Badge
											className="h-auto max-w-full wrap-anywhere whitespace-normal"
											variant="outline"
										>
											{tag.name}
										</Badge>
									</li>
								))}
							</ul>
						) : (
							<p className="text-muted-foreground text-sm">{t.noTags}</p>
						)}
					</section>
				</div>
				<section aria-labelledby="agent-author" className={SECTION_CLASSES}>
					<h2 className={SECTION_HEADING_CLASSES} id="agent-author">
						{t.author}
					</h2>
					<p className="text-sm/6 break-words whitespace-pre-line">
						{agent.authorDescription}
					</p>
					<dl className="space-y-1">
						<dt className="text-muted-foreground text-xs">{t.payoutAddress}</dt>
						<dd className="flex min-w-0 items-start gap-2">
							<code className="min-w-0 flex-1 font-mono text-xs/7 break-all">
								{agent.payoutAddress}
							</code>
							<CopyButton
								copiedMessage={t.addressCopied}
								failedMessage={t.addressCopyFailed}
								label={t.copyAddress}
								text={agent.payoutAddress}
							/>
						</dd>
					</dl>
				</section>
			</div>
		</article>
	);
};

export const AgentDetailView = ({ agentId }: { agentId: string }) => {
	const { ready } = useAuth();
	// 等登录状态恢复后再请求：否则真实模式下请求可能不带 token，作者会先看到自己已下架
	// Agent 的 404，USE FREE 也会在 requireAuth 就绪前显示为可点击但点了没有反应。
	const agent = useGetAgent(agentId, {
		query: { enabled: ready, retry: shouldRetry },
	});
	const { add, isAdding } = useAddFreeAgent(agentId);

	if (!ready) {
		return <AgentDetailSkeleton />;
	}
	// 404 优先：例如作者登出后重新获取已下架的 Agent 得到 404，即使缓存里还有旧数据也不再展示。
	if (isNotFoundError(agent.error)) {
		return (
			<>
				<title>{messages.agentDetail.notFoundTitle}</title>
				<NotFoundState />
			</>
		);
	}
	if (agent.data) {
		return <AgentContent adding={isAdding} agent={agent.data} onAdd={add} />;
	}
	if (agent.isError) {
		const retry = async () => {
			await agent.refetch();
		};
		return (
			<div className="py-6 sm:py-8">
				<Empty className="border">
					<p role="alert">{messages.agentDetail.loadFailed}</p>
					<Button
						disabled={agent.isFetching}
						onClick={retry}
						type="button"
						variant="outline"
					>
						{messages.agentDetail.retry}
					</Button>
				</Empty>
			</div>
		);
	}
	return <AgentDetailSkeleton />;
};
