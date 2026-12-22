import { expect, test } from "@playwright/test";

const MARKET_PATH = /\/agents$/u;
const ACCOUNT_PATH = /\/me$/u;
const NEW_TASK_PATH = /\/tasks\/new$/u;
const LIGHT_THEME = /\blight\b/u;
const DARK_THEME = /\bdark\b/u;

test("continues a protected desktop link after mock login", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/");
	await expect(page).toHaveURL(MARKET_PATH);
	const nav = page.getByRole("navigation", { name: "Main" });
	await expect(nav.getByRole("link")).toHaveText([
		"Agent",
		"Jobs",
		"Dashboard",
	]);
	await expect(nav.getByRole("link", { name: "Agent" })).toHaveAttribute(
		"aria-current",
		"page"
	);
	await page.keyboard.press("Tab");
	await expect(
		page.getByRole("link", { name: "Skip to content" })
	).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(page.getByRole("main")).toBeFocused();
	const marketUrl = page.url();
	await nav.getByRole("link", { name: "Dashboard" }).click();
	const dialog = page.getByRole("dialog", { name: "Mock login" });
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await expect(dialog).toBeHidden();
	await expect(page).toHaveURL(marketUrl);
	await nav.getByRole("link", { name: "Dashboard" }).click();
	await dialog.getByRole("button", { name: "Continue as test user" }).click();
	await expect(page).toHaveURL(ACCOUNT_PATH);
	await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
		"aria-current",
		"page"
	);
	await expect(page.getByRole("heading", { name: "My Account" })).toBeVisible();
	const account = page.getByRole("button", { name: "0x7e57…0001" });
	await expect(account).toBeVisible();
	await page.reload();
	await account.press("Enter");
	await page.getByRole("menuitem", { name: "Log out" }).press("Enter");
	await expect(
		page.getByRole("banner").getByRole("button", { name: "Log in" })
	).toBeFocused();
	await expect(
		page.getByRole("heading", { name: "Please log in to continue." })
	).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		1440
	);
});

test("uses the mobile menu with a keyboard and continues to the protected route", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto("/agents");
	const trigger = page.getByRole("button", { name: "Open navigation menu" });
	await trigger.focus();
	await page.keyboard.press("Enter");
	const drawer = page.getByRole("dialog", { name: "Navigation" });
	await expect(drawer).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(drawer).toBeHidden();
	await expect(trigger).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(drawer).toBeVisible();
	await page.setViewportSize({ width: 768, height: 812 });
	await expect(drawer).toBeHidden();
	await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
	await page.setViewportSize({ width: 375, height: 812 });
	await trigger.press("Enter");
	await expect(drawer.getByRole("link")).toHaveText([
		"Agent",
		"Jobs",
		"Dashboard",
	]);
	await drawer.getByRole("link", { name: "Jobs" }).press("Enter");
	const login = page.getByRole("dialog", { name: "Mock login" });
	await login.getByRole("button", { name: "Continue as test user" }).click();
	await expect(page).toHaveURL(NEW_TASK_PATH);
	await expect(
		page.getByRole("heading", { name: "Post a Task" })
	).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		375
	);
});

test("keeps a direct protected URL and applies the selected theme", async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/tasks/new");
	const html = page.locator("html");
	await expect(html).toHaveClass(DARK_THEME);
	await expect(
		page.getByRole("heading", { name: "Please log in to continue." })
	).toBeVisible();
	await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
	await page.getByRole("button", { name: "Continue as test user" }).click();
	await expect(page).toHaveURL(NEW_TASK_PATH);
	await expect(
		page.getByRole("heading", { name: "Post a Task" })
	).toBeVisible();
	const theme = page.getByRole("button", { name: "Toggle theme" });
	await theme.click();
	await page.getByRole("menuitemradio", { name: "Light" }).click();
	await expect(html).toHaveClass(LIGHT_THEME);
	await expect(page.getByRole("menu")).toBeHidden();
	await theme.click();
	await page.getByRole("menuitemradio", { name: "Dark" }).click();
	await expect(html).toHaveClass(DARK_THEME);
	await expect(page.getByRole("menu")).toBeHidden();
	await theme.click();
	await page.getByRole("menuitemradio", { name: "System" }).click();
	await page.emulateMedia({ colorScheme: "light" });
	await expect(html).toHaveClass(LIGHT_THEME);
});
