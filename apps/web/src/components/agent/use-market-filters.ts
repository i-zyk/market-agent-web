"use client";

import type { Category, Tag } from "@market-agent-web/api-client";
import { useSearchParams } from "next/navigation";
import { startTransition, useEffect, useState } from "react";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { MarketFilters } from "./parse-market-filters";
import {
	DEFAULT_MARKET_FILTERS,
	normalizeMarketKeyword,
	parseMarketFilters,
	writeMarketFilters,
} from "./parse-market-filters";

const SEARCH_DELAY_MS = 300;

interface SearchDraft {
	originalKeyword: string;
	value: string;
}

const replaceFilters = (
	categories: readonly Category[] | undefined,
	update: (current: MarketFilters) => MarketFilters
): boolean => {
	const url = new URL(window.location.href);
	const current = parseMarketFilters(url.searchParams, categories);
	const next = update(current);
	if (next === current) {
		return false;
	}
	writeMarketFilters(url.searchParams, next);
	if (url.href === window.location.href) {
		return false;
	}
	window.history.replaceState(null, "", url);
	return true;
};

export const useMarketFilters = (categories?: readonly Category[]) => {
	const params = useSearchParams();
	const filters = parseMarketFilters(params, categories);
	const [draft, setDraft] = useState<SearchDraft | null>(null);
	const activeDraft = draft?.originalKeyword === filters.keyword ? draft : null;
	const debouncedDraft = useDebouncedValue(activeDraft, SEARCH_DELAY_MS);

	useEffect(() => {
		const discardDraft = () => setDraft(null);
		window.addEventListener("popstate", discardDraft);
		return () => window.removeEventListener("popstate", discardDraft);
	}, []);

	useEffect(() => {
		if (!debouncedDraft || debouncedDraft !== activeDraft) {
			return;
		}
		const keyword = normalizeMarketKeyword(debouncedDraft.value);
		startTransition(() => {
			const replaced = replaceFilters(categories, (current) => {
				if (
					current.keyword !== debouncedDraft.originalKeyword ||
					current.keyword === keyword
				) {
					return current;
				}
				return { ...current, keyword, page: 1 };
			});
			if (replaced) {
				// Keep the raw input while associating it with the URL just written.
				setDraft((current) =>
					current === debouncedDraft
						? { ...current, originalKeyword: keyword }
						: current
				);
			}
		});
	}, [activeDraft, categories, debouncedDraft]);

	const setKeyword = (value: string) => {
		if (value === "") {
			setDraft(null);
			replaceFilters(categories, (current) =>
				current.keyword === "" ? current : { ...current, keyword: "", page: 1 }
			);
			return;
		}
		const liveParams = new URLSearchParams(window.location.search);
		setDraft({
			originalKeyword: normalizeMarketKeyword(liveParams.get("q") ?? ""),
			value,
		});
	};

	const setCategoryId = (categoryId: string | null) =>
		replaceFilters(categories, (current) =>
			current.categoryId === categoryId
				? current
				: { ...current, categoryId, tagIds: [], page: 1 }
		);

	const toggleTag = (tag: Tag) =>
		replaceFilters(categories, (current) => {
			if (current.categoryId !== tag.categoryId) {
				return current;
			}
			const tagIds = current.tagIds.includes(tag.id)
				? current.tagIds.filter((id) => id !== tag.id)
				: [...current.tagIds, tag.id];
			return { ...current, tagIds, page: 1 };
		});

	const toggleFreeOnly = () =>
		replaceFilters(categories, (current) => ({
			...current,
			freeOnly: !current.freeOnly,
			page: 1,
		}));

	const clearFilters = () => {
		setDraft(null);
		replaceFilters(categories, () => DEFAULT_MARKET_FILTERS);
	};

	const getPageHref = (page: number) => {
		const nextParams = new URLSearchParams(params);
		writeMarketFilters(nextParams, { ...filters, page });
		const query = nextParams.toString();
		return query ? (`/agents?${query}` as const) : "/agents";
	};

	return {
		filters,
		searchText: activeDraft?.value ?? filters.keyword,
		setKeyword,
		setCategoryId,
		toggleTag,
		toggleFreeOnly,
		clearFilters,
		getPageHref,
	};
};
