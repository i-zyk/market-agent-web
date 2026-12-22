"use client";

import {
	getListAgentsUrl,
	useListAgents,
	useListCategories,
} from "@market-agent-web/api-client";
import { Button, buttonVariants } from "@market-agent-web/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyHeader,
	EmptyTitle,
} from "@market-agent-web/ui/components/empty";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { PaginationBar } from "@/components/pagination-bar";
import { messages } from "@/messages/en";

import { AgentCard } from "./agent-card";
import {
	AgentMarketSkeleton,
	MARKET_GRID_CLASSES,
} from "./agent-card-skeleton";
import { MarketFilters } from "./market-filters";
import { useMarketFilters } from "./use-market-filters";

const PAGE_SIZE = 20;

interface EmptyResultsProps {
	firstPageHref?: Route;
	hasFilters: boolean;
	onClearFilters: () => void;
}

const EmptyResults = ({
	firstPageHref,
	hasFilters,
	onClearFilters,
}: EmptyResultsProps) => {
	let message: string = messages.market.noAgents;
	if (firstPageHref) {
		message = messages.market.pageUnavailable;
	} else if (hasFilters) {
		message = messages.market.noMatches;
	}

	return (
		<Empty className="border">
			<EmptyHeader role="status">
				<EmptyTitle>{message}</EmptyTitle>
			</EmptyHeader>
			{firstPageHref || hasFilters ? (
				<EmptyContent className="flex-row flex-wrap justify-center">
					{firstPageHref ? (
						<Link
							className={buttonVariants({ variant: "outline" })}
							href={firstPageHref}
						>
							{messages.market.firstPage}
						</Link>
					) : null}
					{hasFilters ? (
						<Button onClick={onClearFilters} type="button" variant="outline">
							{messages.market.clearFilters}
						</Button>
					) : null}
				</EmptyContent>
			) : null}
		</Empty>
	);
};

export const AgentMarket = () => {
	const categories = useListCategories({
		query: { staleTime: Number.POSITIVE_INFINITY },
	});
	const controls = useMarketFilters(categories.data);
	const { filters, getPageHref, clearFilters } = controls;
	const params = {
		categoryId: filters.categoryId ?? undefined,
		tagIds: filters.tagIds.length ? filters.tagIds : undefined,
		freeOnly: filters.freeOnly || undefined,
		keyword: filters.keyword || undefined,
		page: filters.page,
		pageSize: PAGE_SIZE,
	};
	const agents = useListAgents(params, {
		query: {
			enabled: filters.categoryId === null || categories.data !== undefined,
			placeholderData: (previousData, previousQuery) => {
				const previousParams = previousQuery?.queryKey[1];
				if (!previousParams || typeof previousParams !== "object") {
					return;
				}
				const previousOnCurrentPage = { ...previousParams, page: params.page };
				return getListAgentsUrl(previousOnCurrentPage) ===
					getListAgentsUrl(params)
					? previousData
					: undefined;
			},
		},
	});

	const isFetching = categories.isFetching || agents.isFetching;
	const retry = async () => {
		await Promise.all([
			categories.isError ? categories.refetch() : undefined,
			agents.isError ? agents.refetch() : undefined,
		]);
	};

	let results: ReactNode;
	if (categories.isError || agents.isError) {
		results = (
			<Empty className="border">
				<p role="alert">{messages.market.loadFailed}</p>
				<Button
					disabled={isFetching}
					onClick={retry}
					type="button"
					variant="outline"
				>
					{messages.market.retry}
				</Button>
			</Empty>
		);
	} else if (
		!agents.data ||
		(agents.isFetching && agents.data.items.length === 0)
	) {
		results = <AgentMarketSkeleton />;
	} else if (agents.data.items.length === 0) {
		results = (
			<EmptyResults
				firstPageHref={filters.page > 1 ? getPageHref(1) : undefined}
				hasFilters={Boolean(
					filters.categoryId || filters.freeOnly || filters.keyword
				)}
				onClearFilters={clearFilters}
			/>
		);
	} else {
		results = (
			<>
				<ul className={MARKET_GRID_CLASSES}>
					{agents.data.items.map((agent) => (
						<li className="min-w-0" key={agent.id}>
							<AgentCard agent={agent} />
						</li>
					))}
				</ul>
				<PaginationBar
					getPageHref={getPageHref}
					page={filters.page}
					pageCount={Math.ceil(agents.data.total / agents.data.pageSize)}
				/>
			</>
		);
	}

	return (
		<div className="min-w-0 space-y-5">
			<MarketFilters categories={categories.data} controls={controls} />
			<section
				aria-busy={isFetching}
				aria-label={messages.market.results}
				className="min-w-0 space-y-5"
			>
				{results}
			</section>
		</div>
	);
};
