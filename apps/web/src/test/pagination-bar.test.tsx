import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { PaginationBar } from "@/components/pagination-bar";

const PAGE_COUNT = 5;

const getAgentsPageHref = (page: number) => `/agents?page=${page}` as const;

it("renders buttons in button mode and reports the chosen page", async () => {
	const user = userEvent.setup();
	const onPageChange = vi.fn();
	render(
		<PaginationBar
			onPageChange={onPageChange}
			page={2}
			pageCount={PAGE_COUNT}
		/>
	);

	expect(screen.queryAllByRole("link")).toHaveLength(0);
	expect(
		screen.getByRole("button", { name: "Page 2" }).getAttribute("aria-current")
	).toBe("page");

	await user.click(screen.getByRole("button", { name: "Go to next page" }));
	await user.click(screen.getByRole("button", { name: "Page 5" }));
	await user.click(screen.getByRole("button", { name: "Go to previous page" }));

	expect(onPageChange.mock.calls).toEqual([[3], [5], [1]]);
});

it("renders links in link mode", () => {
	render(
		<PaginationBar getPageHref={getAgentsPageHref} page={1} pageCount={2} />
	);

	expect(
		screen.getByRole("link", { name: "Page 2" }).getAttribute("href")
	).toBe("/agents?page=2");
});
