import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const AGENT_DETAIL_PATH = /\/agents\/[0-9a-f-]{36}$/u;
const VIEWPORT_HEIGHT = 900;

const AGENT = {
	name: "E2E Launch Writer",
	description:
		"Accepts an English product brief and returns a launch post and two headline options. Supports briefs up to 800 words.",
	authorDescription: "Built by the end-to-end test team.",
	endpoint: "https://agents.example.com/e2e-launch-writer",
} as const;

const seed = createSeedDatabase();

const findSeedAgent = (name: string) => {
	const agent = seed.agents.find((candidate) => candidate.name === name);
	if (!agent) {
		throw new Error(`Mock seed has no agent named "${name}".`);
	}
	return agent;
};

const ownAgent = findSeedAgent("Inbox Ace");
const otherAgent = findSeedAgent("Launch Copy Pro");

const expectNoHorizontalScroll = async (page: Page, width: number) => {
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		width
	);
};

const logInFromGuard = async (page: Page) => {
	await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
	await page
		.getByRole("dialog", { name: "Mock login" })
		.getByRole("button", { name: "Continue as test user" })
		.click();
	await expect(
		page.getByRole("heading", { level: 1, name: "Upload an Agent" })
	).toBeVisible();
};

test("uploads an agent that can then be found in the market", async ({
	page,
}) => {
	const width = 1440;
	await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
	await page.goto("/agents/new");
	await logInFromGuard(page);

	await expect(page.getByLabel("Payout wallet address")).toHaveValue(
		"0x7e57000000000000000000000000000000000001"
	);
	await expect(
		page.getByRole("switch", { name: "Free to use" })
	).not.toBeChecked();
	await page.getByLabel("Name").fill(AGENT.name);
	await page.getByRole("combobox", { name: "Category" }).click();
	await page.getByRole("option", { name: "Copywriting" }).click();
	await page.getByRole("button", { name: "Marketing Copy" }).click();
	await page.getByRole("button", { name: "SEO" }).click();
	const description = page.getByLabel("Agent description");
	const example = page.getByText(
		"Accepts a plain-text product brief and returns one launch post and three headline options. Supports English briefs up to 1,000 words."
	);
	await expect(description).toHaveValue("");
	await expect(example).toBeVisible();
	await description.fill(AGENT.description);
	await expect(example).toBeVisible();
	await page.getByLabel("Author description").fill(AGENT.authorDescription);
	await page.getByLabel("Endpoint URL").fill(AGENT.endpoint);
	await expectNoHorizontalScroll(page, width);
	await page.getByRole("button", { name: "Upload agent" }).click();

	await expect(page).toHaveURL(AGENT_DETAIL_PATH);
	await expect(
		page.getByRole("heading", { level: 1, name: AGENT.name })
	).toBeVisible();
	await expect(page.getByText("Agent uploaded and listed")).toBeVisible();
	await expect(page.getByRole("region", { name: "Description" })).toContainText(
		AGENT.description
	);
	await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();

	await page
		.getByRole("navigation", { name: "Main" })
		.getByRole("link", { name: "Agent", exact: true })
		.click();
	await page.getByRole("searchbox", { name: "Search agents" }).fill(AGENT.name);
	await expect(
		page.getByRole("article").getByRole("link", { name: AGENT.name })
	).toBeVisible();
	await expect(page.getByRole("article")).toHaveCount(1);
});

test("completes the whole form with only the keyboard on a narrow viewport", async ({
	page,
}) => {
	const width = 375;
	await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
	await page.goto("/agents/new");
	await page
		.getByRole("main")
		.getByRole("button", { name: "Log in" })
		.press("Enter");
	await page
		.getByRole("dialog", { name: "Mock login" })
		.getByRole("button", { name: "Continue as test user" })
		.press("Enter");

	// 分类数据到达后才有分类选择框，等它出现再开始填写。
	const category = page.getByRole("combobox", { name: "Category" });
	await expect(category).toBeVisible();
	const name = page.getByLabel("Name");
	await name.focus();
	await page.keyboard.type(AGENT.name);

	await page.keyboard.press("Tab");
	await expect(category).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(page.getByRole("listbox")).toBeVisible();
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Home");
	await expect(page.getByRole("option", { name: "Copywriting" })).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(category.locator('[data-slot="select-value"]')).toHaveText(
		"Copywriting"
	);
	// 选完后焦点回到分类选择框，再继续 Tab。
	await expect(page.getByRole("listbox")).toBeHidden();
	await expect(category).toBeFocused();

	await page.keyboard.press("Tab");
	const marketing = page.getByRole("button", { name: "Marketing Copy" });
	await expect(marketing).toBeFocused();
	await page.keyboard.press("Space");
	await page.keyboard.press("ArrowRight");
	await expect(page.getByRole("button", { name: "SEO" })).toBeFocused();
	await page.keyboard.press("Space");
	await expect(marketing).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByText("2 / 10 selected")).toBeVisible();

	await page.keyboard.press("Tab");
	await expect(page.getByLabel("Agent description")).toBeFocused();
	await page.keyboard.type(AGENT.description);
	await page.keyboard.press("Tab");
	await expect(page.getByLabel("Author description")).toBeFocused();
	await page.keyboard.type(AGENT.authorDescription);
	await page.keyboard.press("Tab");
	const endpoint = page.getByLabel("Endpoint URL");
	await expect(endpoint).toBeFocused();
	await page.keyboard.type("http://agents.example.com/insecure");
	await page.keyboard.press("Tab");
	await expect(endpoint).toHaveAttribute("aria-invalid", "true");
	await expect(
		page.getByText("Enter a valid URL that starts with https://.")
	).toBeVisible();
	await expect(page.getByLabel("Payout wallet address")).toBeFocused();
	await page.keyboard.press("Tab");
	const free = page.getByRole("switch", { name: "Free to use" });
	await expect(free).toBeFocused();
	await page.keyboard.press("Space");
	await expect(free).toBeChecked();
	await page.keyboard.press("Tab");
	const submit = page.getByRole("button", { name: "Upload agent" });
	await expect(submit).toBeFocused();
	await expectNoHorizontalScroll(page, width);

	// 提交失败：焦点移到第一个出错字段。
	await page.keyboard.press("Enter");
	await expect(endpoint).toBeFocused();
	await page.keyboard.press("ControlOrMeta+A");
	await page.keyboard.type(AGENT.endpoint);
	await expect(endpoint).not.toHaveAttribute("aria-invalid", "true");
	await page.keyboard.press("Enter");

	await expect(page).toHaveURL(AGENT_DETAIL_PATH);
	await expect(
		page.getByRole("heading", { level: 1, name: AGENT.name })
	).toBeVisible();
	await expectNoHorizontalScroll(page, width);
});

test("edits an own agent and shows the update on its details", async ({
	page,
}) => {
	const width = 1440;
	await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
	await page.goto(`/agents/${ownAgent.id}/edit`);
	await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
	await page
		.getByRole("dialog", { name: "Mock login" })
		.getByRole("button", { name: "Continue as test user" })
		.click();

	const name = page.getByLabel("Name");
	await expect(name).toHaveValue(ownAgent.name);
	await expect(page.getByLabel("Endpoint URL")).toHaveValue(ownAgent.endpoint);
	await name.fill(`${ownAgent.name} v2`);
	await page.getByRole("button", { name: "Save changes" }).click();

	await expect(page).toHaveURL(`/agents/${ownAgent.id}`);
	await expect(page.getByText("Changes saved")).toBeVisible();
	await expect(
		page.getByRole("heading", { level: 1, name: `${ownAgent.name} v2` })
	).toBeVisible();
	await expectNoHorizontalScroll(page, width);
});

test("does not show the form or the endpoint to other authors", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: VIEWPORT_HEIGHT });
	await page.goto(`/agents/${otherAgent.id}/edit`);
	await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
	await page
		.getByRole("dialog", { name: "Mock login" })
		.getByRole("button", { name: "Continue as test user" })
		.click();

	await expect(
		page.getByRole("heading", {
			level: 1,
			name: "You don't have permission to edit this agent",
		})
	).toBeVisible();
	await expect(page.getByRole("textbox")).toHaveCount(0);
	expect(await page.content()).not.toContain(otherAgent.endpoint);
	await expectNoHorizontalScroll(page, 375);
});
