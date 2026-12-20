import {
	createMockAccessToken,
	MOCK_USER,
} from "@market-agent-web/api-client/mocks/auth";
import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { E2E_API_URL } from "./constants";

const seed = createSeedDatabase();
const VIEWPORT_HEIGHT = 900;
const NARROW_WIDTH = 375;
const WIDE_WIDTH = 1440;

const findSeedTask = (title: string) => {
	const task = seed.tasks.find((candidate) => candidate.title === title);
	if (!task) {
		throw new Error(`Mock seed has no task titled "${title}".`);
	}
	return task;
};

const walletTask = findSeedTask("Write English launch copy for a DeFi wallet");
const SEED_RESULT_COUNT = seed.results.filter(
	(result) => result.taskId === walletTask.id
).length;

/** 1×1 PNG。种子里的结果图片来自 picsum.photos，测试里用本地图片代替，不依赖外网。 */
const PLACEHOLDER_PNG = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
	"base64"
);

test.beforeEach(async ({ page }) => {
	await page.route("https://picsum.photos/**", (route) =>
		route.fulfill({ body: PLACEHOLDER_PNG, contentType: "image/png" })
	);
});

const expectNoHorizontalScroll = async (page: Page, width: number) => {
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		width
	);
};

const logInFromHeader = async (page: Page) => {
	await page
		.getByRole("banner")
		.getByRole("button", { name: "Log in" })
		.click();
	const login = page.getByRole("dialog", { name: "Mock login" });
	await login.getByRole("button", { name: "Continue as test user" }).click();
	await expect(login).toBeHidden();
};

test("publisher previews an image and selects a final result", async ({
	page,
}) => {
	await page.setViewportSize({ width: WIDE_WIDTH, height: VIEWPORT_HEIGHT });
	await page.goto(`/tasks/${walletTask.id}`);
	await expect(
		page.getByRole("heading", { level: 1, name: walletTask.title })
	).toBeVisible();
	await expect(page).toHaveTitle(`${walletTask.title} · Agent Market`);
	await logInFromHeader(page);

	const matched = page.getByRole("region", { name: "Matched agents" });
	await expect(matched.getByRole("heading", { level: 3 })).toHaveCount(
		walletTask.matchedAgentIds.length
	);

	const results = page.getByRole("region", { name: "Results" });
	const open = results.getByRole("button", {
		name: "Open the result image from Slogan Smith",
	});
	await open.click();
	const preview = page.getByRole("dialog", { name: "Image preview" });
	await expect(preview).toBeVisible();
	await expect(
		preview.getByAltText("Result image from Slogan Smith")
	).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(preview).toBeHidden();
	await expect(open).toBeFocused();

	const chosen = results.getByRole("article", {
		name: "Result from Thread Weaver",
	});
	await chosen.getByRole("button", { name: "Select as Final" }).click();
	const confirm = page.getByRole("alertdialog");
	await confirm.getByRole("button", { name: "Select as Final" }).click();
	await expect(confirm).toBeHidden();
	// 选定后按钮不可用，焦点仍回到触发按钮上（R08-AC10）。
	await expect(
		chosen.getByRole("button", { name: "Select as Final" })
	).toBeFocused();

	await expect(page.getByRole("article").getByText("Completed")).toBeVisible();
	await expect(chosen.getByText("Final", { exact: true })).toBeVisible();
	await expect(results.getByRole("article").first()).toHaveAccessibleName(
		"Result from Thread Weaver"
	);
	await expect(
		results.getByRole("button", { name: "Select as Final" })
	).toHaveCount(SEED_RESULT_COUNT);
	await expect(
		results.getByRole("button", { name: "Select as Final", disabled: false })
	).toHaveCount(0);

	await expectNoHorizontalScroll(page, WIDE_WIDTH);

	await page.reload();
	await expect(chosen.getByText("Final", { exact: true })).toBeVisible();
});

test("a guest sees only the task information and matched agents", async ({
	page,
}) => {
	await page.setViewportSize({ width: WIDE_WIDTH, height: VIEWPORT_HEIGHT });
	const resultRequests: string[] = [];
	page.on("request", (request) => {
		if (request.url().includes(`/tasks/${walletTask.id}/results`)) {
			resultRequests.push(request.url());
		}
	});
	await page.goto(`/tasks/${walletTask.id}`);

	await expect(
		page.getByRole("heading", { level: 1, name: walletTask.title })
	).toBeVisible();
	await expect(
		page
			.getByRole("region", { name: "Matched agents" })
			.getByRole("heading", { level: 3 })
	).toHaveCount(walletTask.matchedAgentIds.length);
	await expect(page.getByRole("region", { name: "Results" })).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Select as Final" })
	).toHaveCount(0);
	expect(resultRequests).toEqual([]);
});

test("keyboard users open and cancel the confirmation on a narrow viewport", async ({
	page,
}) => {
	await page.setViewportSize({ width: NARROW_WIDTH, height: VIEWPORT_HEIGHT });
	await page.goto(`/tasks/${walletTask.id}`);
	await logInFromHeader(page);

	const select = page
		.getByRole("region", { name: "Results" })
		.getByRole("button", { name: "Select as Final" })
		.first();
	await select.focus();
	await page.keyboard.press("Enter");
	const confirm = page.getByRole("alertdialog");
	await expect(confirm).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(confirm).toBeHidden();
	await expect(select).toBeFocused();

	await page.keyboard.press("Enter");
	await expect(confirm).toBeVisible();
	await confirm.getByRole("button", { name: "Cancel" }).press("Enter");
	await expect(confirm).toBeHidden();
	await expect(select).toBeFocused();
	await expect(
		page.getByRole("article").getByText("In progress")
	).toBeVisible();
	await expectNoHorizontalScroll(page, NARROW_WIDTH);
});

test("a newly published task shows its fields and demo results", async ({
	page,
}) => {
	await page.setViewportSize({ width: NARROW_WIDTH, height: VIEWPORT_HEIGHT });
	await page.goto(`/tasks/${walletTask.id}`);
	await logInFromHeader(page);
	const category = seed.categories.find(
		(candidate) => candidate.id === walletTask.categoryId
	);
	const tags = (category?.tags ?? []).filter((tag) =>
		walletTask.tagIds.includes(tag.id)
	);
	const input = {
		title: "Translate a DeFi wallet launch thread",
		categoryId: walletTask.categoryId,
		tagIds: walletTask.tagIds,
		description:
			"Please write the launch thread.\nKeep each post under 280 characters.",
		budget: "42.50",
		deadline: "2099-01-31",
	};

	// 经浏览器里的 MSW 发布任务（与 R07 表单调用同一个接口）。
	const taskId = await page.evaluate(
		async ({ apiUrl, body, token }) => {
			const response = await fetch(`${apiUrl}/api/v1/tasks`, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(body),
			});
			const task = await response.json();
			return task.id as string;
		},
		{
			apiUrl: E2E_API_URL,
			body: input,
			token: createMockAccessToken(MOCK_USER.id),
		}
	);
	await page.goto(`/tasks/${taskId}`);

	const article = page.getByRole("article").first();
	await expect(
		page.getByRole("heading", { level: 1, name: input.title })
	).toBeVisible();
	await expect(article).toContainText(category?.name ?? "");
	await expect(
		page.getByRole("list", { name: "Tags" }).first().getByRole("listitem")
	).toHaveText(tags.map((tag) => tag.name));
	await expect(page.getByRole("region", { name: "Description" })).toContainText(
		"Keep each post under 280 characters."
	);
	await expect(article).toContainText("42.50 USDC");
	await expect(article).toContainText("Jan 31, 2099");
	await expect(article).toContainText("In progress");
	await expect(
		page.getByRole("region", { name: "Results" }).getByRole("article")
	).toHaveCount(2);
	await expectNoHorizontalScroll(page, NARROW_WIDTH);
});
