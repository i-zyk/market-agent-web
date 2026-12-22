import type { Category } from "@market-agent-web/api-client";

export interface MarketFilters {
	categoryId: string | null;
	freeOnly: boolean;
	keyword: string;
	page: number;
	tagIds: string[];
}

export const DEFAULT_MARKET_FILTERS: MarketFilters = {
	categoryId: null,
	tagIds: [],
	freeOnly: false,
	keyword: "",
	page: 1,
};

const PAGE_DIGITS = /^\d+$/u;
const MAX_KEYWORD_LENGTH = 100;

export const normalizeMarketKeyword = (value: string): string =>
	Array.from(value.trim()).slice(0, MAX_KEYWORD_LENGTH).join("");

const parsePage = (value: string | null): number => {
	if (!(value && PAGE_DIGITS.test(value))) {
		return DEFAULT_MARKET_FILTERS.page;
	}
	const page = Number(value);
	return Number.isSafeInteger(page) && page > 0
		? page
		: DEFAULT_MARKET_FILTERS.page;
};

export const parseMarketFilters = (
	params: Pick<URLSearchParams, "get">,
	categories?: readonly Category[]
): MarketFilters => {
	const requestedCategoryId = params.get("category") || null;
	const category = categories?.find(({ id }) => id === requestedCategoryId);
	const categoryId = categories ? (category?.id ?? null) : requestedCategoryId;
	const requestedTags = categoryId ? (params.get("tags") ?? "").split(",") : [];
	const availableTags = category && new Set(category.tags.map(({ id }) => id));
	const tagIds = [...new Set(requestedTags)].filter(
		(id) => id !== "" && (!availableTags || availableTags.has(id))
	);

	return {
		categoryId,
		tagIds,
		freeOnly: params.get("free") === "1",
		keyword: normalizeMarketKeyword(params.get("q") ?? ""),
		page: parsePage(params.get("page")),
	};
};

export const writeMarketFilters = (
	params: URLSearchParams,
	filters: MarketFilters
): void => {
	const values = {
		category: filters.categoryId,
		tags: filters.categoryId ? filters.tagIds.join(",") : "",
		free: filters.freeOnly ? "1" : "",
		q: filters.keyword,
		page:
			filters.page === DEFAULT_MARKET_FILTERS.page ? "" : String(filters.page),
	};
	for (const [key, value] of Object.entries(values)) {
		if (value) {
			params.set(key, value);
		} else {
			params.delete(key);
		}
	}
};
