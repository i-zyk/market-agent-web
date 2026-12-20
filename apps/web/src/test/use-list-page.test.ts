import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { getPageCount, usePageClamp } from "@/components/me/use-list-page";

const PAGE_SIZE = 20;

const pageOf = (count: number, total: number) => ({
	items: Array.from({ length: count }, (_, index) => index),
	pageSize: PAGE_SIZE,
	total,
});

it("counts at least one page", () => {
	expect(getPageCount(pageOf(0, 0))).toBe(1);
	expect(getPageCount(pageOf(20, 20))).toBe(1);
	expect(getPageCount(pageOf(1, 21))).toBe(2);
});

it("goes back to the last page when the current page became empty", () => {
	const setPage = vi.fn();
	const { result } = renderHook(() =>
		usePageClamp({
			data: pageOf(0, 20),
			isPlaceholderData: false,
			page: 2,
			setPage,
		})
	);
	expect(result.current).toBe(true);
	expect(setPage).toHaveBeenCalledWith(1);
});

it("leaves the page alone on page 1, with items, or with placeholder data", () => {
	const setPage = vi.fn();
	const cases = [
		{ data: pageOf(0, 0), isPlaceholderData: false, page: 1 },
		{ data: pageOf(5, 25), isPlaceholderData: false, page: 2 },
		{ data: pageOf(0, 20), isPlaceholderData: true, page: 2 },
		{ data: undefined, isPlaceholderData: false, page: 3 },
	];
	for (const options of cases) {
		const { result } = renderHook(() => usePageClamp({ ...options, setPage }));
		expect(result.current).toBe(false);
	}
	expect(setPage).not.toHaveBeenCalled();
});
