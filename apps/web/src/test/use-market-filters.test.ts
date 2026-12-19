import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useMarketFilters } from "@/components/agent/use-market-filters";

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(window.location.search),
}));

beforeEach(() => {
	window.history.replaceState(null, "", "/agents");
	vi.useFakeTimers();
});

afterEach(() => vi.useRealTimers());

const advanceTime = (milliseconds: number) => {
	act(() => {
		vi.advanceTimersByTime(milliseconds);
	});
};

it("waits 300 ms and preserves the space in a multi-word search draft", () => {
	const { result, rerender } = renderHook(() => useMarketFilters());

	act(() => result.current.setKeyword("hello "));
	advanceTime(299);
	expect(window.location.search).toBe("");
	advanceTime(1);
	rerender();
	expect(window.location.search).toBe("?q=hello");
	expect(result.current.searchText).toBe("hello ");

	act(() => result.current.setKeyword(`${result.current.searchText}world`));
	advanceTime(300);
	rerender();
	expect(result.current.filters.keyword).toBe("hello world");
});

it("does not restore an old draft when navigating to the market without filters", () => {
	const { result, rerender } = renderHook(() => useMarketFilters());

	act(() => result.current.setKeyword("saved"));
	advanceTime(300);
	expect(window.location.search).toBe("?q=saved");
	window.history.pushState(null, "", "/agents");
	rerender();
	advanceTime(300);

	expect(result.current.searchText).toBe("");
	expect(window.location.search).toBe("");
});

it("applies consecutive Tag changes against the latest URL before React rerenders", () => {
	const branding = { id: "branding", name: "Branding", categoryId: "design" };
	const illustration = {
		id: "illustration",
		name: "Illustration",
		categoryId: "design",
	};
	window.history.replaceState(null, "", "/agents?category=design&page=3");
	const { result, rerender } = renderHook(() => useMarketFilters());

	act(() => {
		result.current.toggleTag(branding);
		result.current.toggleTag(illustration);
	});
	rerender();
	expect(result.current.filters.tagIds).toEqual(["branding", "illustration"]);
	expect(result.current.filters.page).toBe(1);

	act(() => {
		result.current.setCategoryId("development");
		result.current.toggleTag(illustration);
	});
	rerender();
	expect(result.current.filters.tagIds).toEqual([]);
});
