import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import { expect, test } from "@playwright/test";

const copywriting = createSeedDatabase().categories.find(
	({ name }) => name === "Copywriting"
);
const PAGE_SIZE = 20;
const LCP_BUDGET_MS = 2500;
const GRID_VIEWPORTS = [
	{ columns: 1, width: 375 },
	{ columns: 2, width: 640 },
	{ columns: 3, width: 1024 },
	{ columns: 4, width: 1440 },
] as const;

test("restores filters and matching agents from a shared market URL", async ({
	page,
}) => {
	const tags = copywriting?.tags.filter(
		({ name }) => name === "SEO" || name === "Chinese"
	);
	if (!copywriting || tags?.length !== 2) {
		throw new Error("Missing the Copywriting seed category or its tags.");
	}
	const params = new URLSearchParams({
		category: copywriting.id,
		free: "1",
		tags: tags.map(({ id }) => id).join(","),
	});
	await page.goto(`/agents?${params}`);
	const category = page.getByRole("combobox", { name: "Category" });
	const cards = page.getByRole("article");
	await expect(category.locator('[data-slot="select-value"]')).toHaveText(
		"Copywriting"
	);
	await expect(page.getByRole("switch", { name: "Free only" })).toBeChecked();
	await expect(page.getByRole("button", { name: "SEO" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await expect(cards).toHaveCount(1);
	await expect(
		cards.getByRole("link", { name: "Catalog Scribe" })
	).toBeVisible();
	await page.reload();
	await expect(category.locator('[data-slot="select-value"]')).toHaveText(
		"Copywriting"
	);
	await expect(page.getByRole("button", { name: "Chinese" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await expect(cards).toHaveCount(1);
	await expect(
		cards.getByRole("link", { name: "Catalog Scribe" })
	).toBeVisible();
});

test("supports keyboard filtering on a narrow viewport", async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto("/agents?page=2");
	const toggle = page.getByRole("button", { name: "Filters", exact: true });
	const category = page.getByRole("combobox", { name: "Category" });
	await expect(category).toBeHidden();
	await toggle.press("Enter");
	await expect(toggle).toHaveAttribute("aria-expanded", "true");
	await expect(category).toBeEnabled();
	await page.keyboard.press("Tab");
	await expect(category).toBeFocused();
	await category.press("Enter");
	await expect(page.getByRole("listbox")).toBeVisible();
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Home");
	await expect(
		page.getByRole("option", { name: "All", exact: true })
	).toBeFocused();
	await page.keyboard.press("ArrowDown");
	await expect(page.getByRole("option", { name: "Copywriting" })).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(category.locator('[data-slot="select-value"]')).toHaveText(
		"Copywriting"
	);
	expect(new URL(page.url()).searchParams.get("page")).toBeNull();

	const marketing = page.getByRole("button", { name: "Marketing Copy" });
	const seo = page.getByRole("button", { name: "SEO" });
	await marketing.press("Space");
	await page.keyboard.press("ArrowRight");
	await expect(seo).toBeFocused();
	await page.keyboard.press("Space");
	await expect(marketing).toHaveAttribute("aria-pressed", "true");
	await expect(seo).toHaveAttribute("aria-pressed", "true");

	const freeOnly = page.getByRole("switch", { name: "Free only" });
	await freeOnly.press("Space");
	await expect(freeOnly).toBeChecked();
	const search = page.getByRole("searchbox", { name: "Search agents" });
	await search.press("x");
	await expect(page).toHaveURL((url) => url.searchParams.get("q") === "x");
	await toggle.press("Enter");
	await expect(search).toBeHidden();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		375
	);
});

test("paginates and returns to page one when the keyword changes", async ({
	page,
}) => {
	await page.goto("/agents?source=shared");
	const pages = page.getByRole("navigation", { name: "Pagination" });
	const cards = page.getByRole("article");
	await expect(cards).toHaveCount(PAGE_SIZE);
	await pages.getByRole("link", { name: "Go to next page" }).press("Enter");
	await expect(pages.getByRole("link", { name: "Page 2" })).toHaveAttribute(
		"aria-current",
		"page"
	);
	await expect(page).toHaveURL((url) => url.searchParams.get("page") === "2");
	await page.goBack();
	await expect(pages.getByRole("link", { name: "Page 1" })).toHaveAttribute(
		"aria-current",
		"page"
	);
	await expect(page).toHaveURL((url) => !url.searchParams.has("page"));
	await page.goForward();
	await expect(pages.getByRole("link", { name: "Page 2" })).toHaveAttribute(
		"aria-current",
		"page"
	);
	const search = page.getByRole("searchbox", { name: "Search agents" });
	await search.fill("product docs");
	await expect(
		cards.getByRole("link", { name: "Bilingual Bridge" })
	).toBeVisible();
	await expect(page).toHaveURL(
		(url) =>
			url.searchParams.get("source") === "shared" &&
			url.searchParams.get("q") === "product docs" &&
			!url.searchParams.has("page")
	);
	await search.fill("");
	await expect(cards).toHaveCount(PAGE_SIZE);
});

for (const { columns, width } of GRID_VIEWPORTS) {
	test(`shows ${columns} card column(s) without horizontal scrolling at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/agents");
		const cards = page.getByRole("article");
		await expect(cards).toHaveCount(PAGE_SIZE);
		const columnCount = await cards.evaluateAll(
			(articles) =>
				new Set(
					articles.map((article) =>
						Math.round(article.getBoundingClientRect().left)
					)
				).size
		);
		expect(columnCount).toBe(columns);
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth)
		).toBe(width);
	});
}

test("meets the desktop LCP budget in the mock production build", async ({
	page,
}, testInfo) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/agents");
	await expect(page.getByRole("article")).toHaveCount(PAGE_SIZE);
	const lcp = await page.evaluate(async () => {
		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
		);
		return await new Promise<number>((resolve) => {
			const observer = new PerformanceObserver((list) => {
				const latest = list.getEntries().at(-1);
				if (latest) {
					observer.disconnect();
					resolve(latest.startTime);
				}
			});
			observer.observe({ type: "largest-contentful-paint", buffered: true });
		});
	});
	await testInfo.attach("LCP", {
		body: `${lcp.toFixed(1)} ms`,
		contentType: "text/plain",
	});
	expect(lcp).toBeGreaterThan(0);
	expect(lcp).toBeLessThan(LCP_BUDGET_MS);
});
