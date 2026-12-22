import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const seed = createSeedDatabase();

const findSeedAgent = (name: string) => {
	const agent = seed.agents.find((candidate) => candidate.name === name);
	if (!agent) {
		throw new Error(`Mock seed has no agent named "${name}".`);
	}
	return agent;
};

const freeAgent = findSeedAgent("Catalog Scribe");
const DETAIL_VIEWPORTS = [375, 1440] as const;
const VIEWPORT_HEIGHT = 900;

const expectNoHorizontalScroll = async (page: Page, width: number) => {
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		width
	);
};

for (const width of DETAIL_VIEWPORTS) {
	test(`shows every public field without the endpoint at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
		await page.goto(`/agents/${freeAgent.id}`);

		await expect(
			page.getByRole("heading", { level: 1, name: freeAgent.name })
		).toBeVisible();
		await expect(page).toHaveTitle(`${freeAgent.name} · Agent Market`);
		await expect(
			page.getByRole("region", { name: "Description" })
		).toContainText(freeAgent.description);
		await expect(
			page.getByRole("region", { name: "Tags" }).getByRole("listitem")
		).toHaveCount(freeAgent.tagIds.length);
		const author = page.getByRole("region", { name: "Author" });
		await expect(author).toContainText(freeAgent.authorDescription);
		await expect(author.getByText(freeAgent.payoutAddress)).toBeVisible();
		const copy = author.getByRole("button", { name: "Copy wallet address" });
		await copy.focus();
		await expect(copy).toBeFocused();
		expect(await page.content()).not.toContain(freeAgent.endpoint);
		await expectNoHorizontalScroll(page, width);
	});
}

test("adds a free agent after the mock login using only the keyboard on a narrow viewport", async ({
	page,
}) => {
	const width = 375;
	await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
	await page.goto(`/agents/${freeAgent.id}`);

	const useFree = page.getByRole("button", { name: "USE FREE" });
	await useFree.focus();
	await page.keyboard.press("Enter");
	const login = page.getByRole("dialog", { name: "Mock login" });
	await expect(login).toBeVisible();
	await login
		.getByRole("button", { name: "Continue as test user" })
		.press("Enter");
	await expect(login).toBeHidden();

	const added = page.getByRole("button", { name: "Added" });
	await expect(added).toBeDisabled();
	await expect(page.getByText("Added to your agents in use")).toBeVisible();
	await expect(useFree).toBeHidden();
	await expectNoHorizontalScroll(page, width);

	await page.reload();
	await expect(added).toBeDisabled();
	await expect(useFree).toBeHidden();
});
