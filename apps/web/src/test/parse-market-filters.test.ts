import type { Category } from "@market-agent-web/api-client";
import { expect, it } from "vitest";

import {
	DEFAULT_MARKET_FILTERS,
	parseMarketFilters,
	writeMarketFilters,
} from "@/components/agent/parse-market-filters";

const categories: Category[] = [
	{
		id: "design",
		name: "Design",
		tags: [
			{ categoryId: "design", id: "branding", name: "Branding" },
			{ categoryId: "design", id: "illustration", name: "Illustration" },
		],
	},
	{
		id: "development",
		name: "Development",
		tags: [{ categoryId: "development", id: "backend", name: "Backend" }],
	},
];

it("uses the default filters for an empty query", () => {
	expect(parseMarketFilters(new URLSearchParams(), categories)).toEqual(
		DEFAULT_MARKET_FILTERS
	);
});

it("reads valid filters, trims the keyword and discards duplicate or foreign tags", () => {
	const params = new URLSearchParams(
		"category=design&tags=branding%2C%2Cbackend%2Cillustration%2Cbranding&free=1&q=+brand+guide+&page=3"
	);
	expect(parseMarketFilters(params, categories)).toEqual({
		categoryId: "design",
		tagIds: ["branding", "illustration"],
		freeOnly: true,
		keyword: "brand guide",
		page: 3,
	});
});

it("keeps category and tags before categories load and ignores unknown values once loaded", () => {
	const params = new URLSearchParams("category=unknown&tags=other&free=0");
	expect(parseMarketFilters(params)).toEqual({
		...DEFAULT_MARKET_FILTERS,
		categoryId: "unknown",
		tagIds: ["other"],
	});
	expect(parseMarketFilters(params, categories)).toEqual(
		DEFAULT_MARKET_FILTERS
	);
	expect(parseMarketFilters(params, [])).toEqual(DEFAULT_MARKET_FILTERS);
});

it("ignores tags when no category is selected", () => {
	const params = new URLSearchParams("tags=branding&free=true&q=+++");
	expect(parseMarketFilters(params, categories)).toEqual(
		DEFAULT_MARKET_FILTERS
	);
});

it.each(["0", "-1", "abc", "1.5", "2e2", "9007199254740992"])(
	"falls back to page 1 for %s",
	(page) => {
		const params = new URLSearchParams({ page });
		expect(parseMarketFilters(params).page).toBe(1);
	}
);

it("limits a URL keyword to the API's maximum length without splitting a character", () => {
	const keyword = `${"界".repeat(99)}🧪`;
	const params = new URLSearchParams({ q: `${keyword}x` });
	expect(parseMarketFilters(params).keyword).toBe(keyword);
});

it("writes shareable filters, omits defaults and preserves other query parameters", () => {
	const params = new URLSearchParams("source=shared&free=1&page=4");
	const filters = {
		...DEFAULT_MARKET_FILTERS,
		categoryId: "design",
		tagIds: ["branding", "illustration"],
		keyword: "brand guide",
	};
	writeMarketFilters(params, filters);
	expect(parseMarketFilters(params, categories)).toEqual(filters);
	expect(params.toString()).toBe(
		"source=shared&category=design&tags=branding%2Cillustration&q=brand+guide"
	);
	writeMarketFilters(params, DEFAULT_MARKET_FILTERS);
	expect(params.toString()).toBe("source=shared");
});
