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
const myListedAgent = findSeedAgent("Inbox Ace");
const myUnlistedAgent = findSeedAgent("Headline Hero");
const NARROW_WIDTH = 375;
const VIEWPORT_HEIGHT = 812;
const AGENTS_TAB_URL = /\?tab=agents$/u;
const IN_USE_TAB_URL = /\?tab=in-use$/u;
const WALLET_TAB_URL = /\?tab=wallet$/u;

const expectNoHorizontalScroll = async (page: Page, width: number) => {
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		width
	);
};

/** 打开需要登录的页面，再用模拟登录以测试用户身份进入。 */
const openSignedIn = async (page: Page, path: string) => {
	await page.goto(path);
	await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
	const login = page.getByRole("dialog", { name: "Mock login" });
	await login.getByRole("button", { name: "Continue as test user" }).click();
	await expect(login).toBeHidden();
};

const searchMarket = async (page: Page, name: string) => {
	await page.goto(`/agents?q=${encodeURIComponent(name)}`);
};

test("adds a free agent, sees it in Agents in Use, removes it, and can add it again", async ({
	page,
}) => {
	await openSignedIn(page, "/me?tab=in-use");
	await expect(
		page.getByRole("heading", { name: "Chart Studio" })
	).toBeVisible();
	await expect(
		page.getByRole("heading", { name: freeAgent.name })
	).toBeHidden();

	await page.goto(`/agents/${freeAgent.id}`);
	await page.getByRole("button", { name: "USE FREE" }).click();
	await expect(page.getByRole("button", { name: "Added" })).toBeDisabled();

	await page.goto("/me?tab=in-use");
	await expect(
		page.getByRole("tab", { name: "Agents in Use", selected: true })
	).toBeVisible();
	const card = page
		.getByRole("listitem")
		.filter({ has: page.getByRole("heading", { name: freeAgent.name }) });
	await expect(card).toBeVisible();
	await card.getByRole("button", { name: `Remove ${freeAgent.name}` }).click();
	await expect(
		page.getByText(`${freeAgent.name} removed from your agents in use`)
	).toBeVisible();
	await expect(
		page.getByRole("heading", { name: freeAgent.name })
	).toBeHidden();

	await page.goto(`/agents/${freeAgent.id}`);
	await expect(page.getByRole("button", { name: "USE FREE" })).toBeEnabled();
	await expect(page.getByRole("button", { name: "Added" })).toBeHidden();
});

test("unlists my agent so the market no longer shows it, then relists it", async ({
	page,
}) => {
	await openSignedIn(page, "/me?tab=agents");
	const row = page
		.getByRole("listitem")
		.filter({ has: page.getByRole("heading", { name: myListedAgent.name }) });
	await row
		.getByRole("button", { name: `Unlist ${myListedAgent.name}` })
		.click();
	const dialog = page.getByRole("alertdialog", {
		name: `Unlist ${myListedAgent.name}?`,
	});
	await dialog.getByRole("button", { name: "Unlist" }).click();
	await expect(dialog).toBeHidden();
	await expect(row.getByText("Unlisted")).toBeVisible();

	await searchMarket(page, myListedAgent.name);
	await expect(
		page.getByRole("heading", { name: myListedAgent.name })
	).toBeHidden();
	await expect(page.getByText("No agents match these filters.")).toBeVisible();

	await page.goto("/me?tab=agents");
	await row
		.getByRole("button", { name: `Relist ${myListedAgent.name}` })
		.click();
	await expect(row.getByText("Listed", { exact: true })).toBeVisible();

	await searchMarket(page, myListedAgent.name);
	await expect(
		page.getByRole("heading", { name: myListedAgent.name })
	).toBeVisible();
});

test("switches tabs and runs every action with only the keyboard at 375px", async ({
	page,
}) => {
	await page.setViewportSize({ width: NARROW_WIDTH, height: VIEWPORT_HEIGHT });
	await openSignedIn(page, "/me");

	// My Tasks：方向键切到 My Agents，URL 同步。
	const tasksTab = page.getByRole("tab", { name: "My Tasks" });
	await expect(tasksTab).toHaveAttribute("aria-selected", "true");
	await tasksTab.focus();
	await page.keyboard.press("ArrowRight");
	const agentsTab = page.getByRole("tab", { name: "My Agents" });
	await expect(agentsTab).toBeFocused();
	await expect(agentsTab).toHaveAttribute("aria-selected", "true");
	await expect(page).toHaveURL(AGENTS_TAB_URL);
	await expectNoHorizontalScroll(page, NARROW_WIDTH);

	// My Agents：Unlist 打开确认，Esc 取消后焦点回到按钮；Relist 直接执行。
	const unlist = page.getByRole("button", {
		name: `Unlist ${myListedAgent.name}`,
	});
	await unlist.focus();
	await page.keyboard.press("Enter");
	const dialog = page.getByRole("alertdialog");
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await expect(unlist).toBeFocused();

	const relist = page.getByRole("button", {
		name: `Relist ${myUnlistedAgent.name}`,
	});
	await relist.focus();
	await page.keyboard.press("Enter");
	const relisted = page.getByRole("button", {
		name: `Unlist ${myUnlistedAgent.name}`,
	});
	await expect(relisted).toBeFocused();
	await expectNoHorizontalScroll(page, NARROW_WIDTH);

	// Agents in Use：用 Enter 移除。
	await agentsTab.focus();
	await page.keyboard.press("ArrowRight");
	await expect(page).toHaveURL(IN_USE_TAB_URL);
	const remove = page.getByRole("button", { name: "Remove Chart Studio" });
	await remove.focus();
	await page.keyboard.press("Enter");
	await expect(
		page.getByRole("heading", { name: "Chart Studio" })
	).toBeHidden();
	await expect(
		page.getByRole("button", { name: "Remove Bilingual Bridge" })
	).toBeVisible();
	await expectNoHorizontalScroll(page, NARROW_WIDTH);

	// Wallet：三张占位卡片。
	await page.getByRole("tab", { name: "Agents in Use" }).focus();
	await page.keyboard.press("ArrowRight");
	await expect(page).toHaveURL(WALLET_TAB_URL);
	await expect(page.getByText("Coming soon")).toHaveCount(3);
	await expectNoHorizontalScroll(page, NARROW_WIDTH);

	// 刷新后保持当前标签。
	await page.reload();
	await expect(
		page.getByRole("tab", { name: "Wallet", selected: true })
	).toBeVisible();
});
