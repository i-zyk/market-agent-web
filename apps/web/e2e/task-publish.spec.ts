import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const TASK_DETAIL_PATH = /\/tasks\/[0-9a-f-]{36}$/u;
const VIEWPORT_HEIGHT = 900;
/** 种子里「Copywriting + Marketing Copy + English」的上架 Agent 数量（另有一个已下架的不计入）。 */
const MATCHING_AGENTS = 4;
const AGENT_COUNT_TEXT = /\d+ agents? match/u;

const TASK = {
	title: "E2E launch thread for a wallet",
	category: "Copywriting",
	tags: ["Marketing Copy", "English"],
	description:
		"Write a launch thread for our wallet.\nKeep each post under 280 characters.",
	budget: "42.50",
	deadline: "2099-01-31",
} as const;

const expectNoHorizontalScroll = async (page: Page, width: number) => {
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		width
	);
};

test("posts a task through the form and shows it on the task details", async ({
	page,
}) => {
	const width = 1440;
	await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
	await page.goto("/tasks/new");
	await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
	await page
		.getByRole("dialog", { name: "Mock login" })
		.getByRole("button", { name: "Continue as test user" })
		.click();
	await expect(
		page.getByRole("heading", { level: 1, name: "Post a Task" })
	).toBeVisible();

	await page.getByLabel("Title").fill(TASK.title);
	await page.getByRole("combobox", { name: "Category" }).click();
	await page.getByRole("option", { name: TASK.category }).click();
	const [firstTag, secondTag] = TASK.tags;
	await page.getByRole("button", { name: firstTag }).click();
	await page.getByRole("button", { name: secondTag }).click();
	await expect(page.getByRole("status")).toContainText(
		`${MATCHING_AGENTS} agents match`
	);
	await page.getByLabel("Task description").fill(TASK.description);
	await page.getByLabel("Budget").fill(TASK.budget);
	await expect(page.getByText("No funds are held in escrow")).toBeVisible();
	await page.getByLabel("Deadline (optional)").fill(TASK.deadline);
	await expectNoHorizontalScroll(page, width);
	await page.getByRole("button", { name: "Post task" }).click();

	await expect(page).toHaveURL(TASK_DETAIL_PATH);
	await expect(page.getByText("Task posted")).toBeVisible();
	await expect(
		page.getByRole("heading", { level: 1, name: TASK.title })
	).toBeVisible();
	const article = page.getByRole("article").first();
	await expect(article).toContainText(TASK.category);
	await expect(
		page.getByRole("list", { name: "Tags" }).first().getByRole("listitem")
	).toHaveText([...TASK.tags]);
	await expect(page.getByRole("region", { name: "Description" })).toContainText(
		"Keep each post under 280 characters."
	);
	await expect(article).toContainText("42.50 USDC");
	await expect(article).toContainText("Jan 31, 2099");
});

test("completes the form with only the keyboard on a narrow viewport", async ({
	page,
}) => {
	const width = 375;
	await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
	await page.goto("/tasks/new");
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
	const title = page.getByLabel("Title");
	await title.focus();
	await page.keyboard.type("Bad");

	await page.keyboard.press("Tab");
	await expect(category).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(page.getByRole("listbox")).toBeVisible();
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Home");
	await expect(page.getByRole("option", { name: TASK.category })).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(category.locator('[data-slot="select-value"]')).toHaveText(
		TASK.category
	);
	await expect(page.getByRole("listbox")).toBeHidden();
	await expect(category).toBeFocused();

	await page.keyboard.press("Tab");
	const marketing = page.getByRole("button", { name: "Marketing Copy" });
	await expect(marketing).toBeFocused();
	await page.keyboard.press("Space");
	await expect(marketing).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByText("1 / 5 selected")).toBeVisible();
	await expect(page.getByRole("status")).toContainText(AGENT_COUNT_TEXT);

	await page.keyboard.press("Tab");
	await expect(page.getByLabel("Task description")).toBeFocused();
	await page.keyboard.type(TASK.description.replace("\n", " "));
	await page.keyboard.press("Tab");
	const budget = page.getByLabel("Budget");
	await expect(budget).toBeFocused();
	await page.keyboard.type(TASK.budget);
	await page.keyboard.press("Tab");
	const deadline = page.getByLabel("Deadline (optional)");
	await expect(deadline).toBeFocused();
	// Chromium 的英文日期控件按「月 日 年」逐段输入。
	await page.keyboard.type("01312099");
	await expect(deadline).toHaveValue(TASK.deadline);
	await expectNoHorizontalScroll(page, width);

	// 提交失败：焦点移到第一个出错字段（标题太短）。
	await page.keyboard.press("Enter");
	await expect(title).toBeFocused();
	await expect(title).toHaveAttribute("aria-invalid", "true");
	await expect(page.getByText("Title must be 5–100 characters.")).toBeVisible();
	await page.keyboard.press("ControlOrMeta+A");
	await page.keyboard.type(TASK.title);
	await expect(title).not.toHaveAttribute("aria-invalid", "true");
	await page.keyboard.press("Enter");

	await expect(page).toHaveURL(TASK_DETAIL_PATH);
	await expect(
		page.getByRole("heading", { level: 1, name: TASK.title })
	).toBeVisible();
	await expectNoHorizontalScroll(page, width);
});
