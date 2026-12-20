import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { UserCenter } from "@/components/me/user-center";

import {
	signInMockUser,
	signOutMockUser,
	spyOnFetch,
} from "./agent-detail-harness";
import {
	describeRequest,
	isApiRequest,
	renderWithSession,
} from "./user-center-harness";

/**
 * `useSearchParams` 跟随 `window.location`：和 Next.js 一样，`history.replaceState` 之后
 * 读到的是新的查询参数，组件随之重新渲染。
 */
vi.mock("next/navigation", async () => {
	const { useSyncExternalStore } = await import("react");
	const listeners = new Set<() => void>();
	const originalReplaceState = window.history.replaceState.bind(window.history);
	window.history.replaceState = (...args) => {
		originalReplaceState(...args);
		for (const listener of listeners) {
			listener();
		}
	};
	const subscribe = (listener: () => void) => {
		listeners.add(listener);
		return () => listeners.delete(listener);
	};
	const getSearch = () => window.location.search;
	return {
		useSearchParams: () =>
			new URLSearchParams(useSyncExternalStore(subscribe, getSearch)),
	};
});

const openAt = (url: string) => {
	window.history.replaceState(null, "", url);
	signInMockUser();
	renderWithSession(<UserCenter />);
};

const currentTabParam = () =>
	new URLSearchParams(window.location.search).get("tab");

const selectedTab = () =>
	screen
		.getAllByRole("tab")
		.find((tab) => tab.getAttribute("aria-selected") === "true");

const apiPaths = (fetchSpy: ReturnType<typeof spyOnFetch>): string[] =>
	fetchSpy.mock.calls
		.filter(([input]) => isApiRequest(input))
		.map(([input, init]) => describeRequest(input, init)?.path ?? "");

beforeEach(() => {
	window.history.replaceState(null, "", "/me");
});

afterEach(() => {
	signOutMockUser();
	vi.restoreAllMocks();
});

it("shows four tabs and opens My Tasks by default", async () => {
	openAt("/me");

	expect(
		screen.getByRole("heading", { level: 1, name: "My Account" })
	).toBeTruthy();
	const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
	expect(tabs).toEqual(["My Tasks", "My Agents", "Agents in Use", "Wallet"]);
	expect(
		screen.getByRole("tablist", { name: "Account sections" })
	).toBeTruthy();
	expect(selectedTab()?.textContent).toBe("My Tasks");
	expect(
		await screen.findByRole("heading", {
			name: "Write English launch copy for a DeFi wallet",
		})
	).toBeTruthy();
	// 没有 `?tab=` 时不改写 URL。
	expect(window.location.search).toBe("");
});

it("opens the tab named in ?tab= and only fetches that tab's data", async () => {
	const fetchSpy = spyOnFetch();
	openAt("/me?tab=agents");

	expect(selectedTab()?.textContent).toBe("My Agents");
	expect(
		await screen.findByRole("heading", { name: "Inbox Ace" })
	).toBeTruthy();
	expect(screen.getByRole("tabpanel").textContent).toContain("Inbox Ace");
	const paths = apiPaths(fetchSpy);
	expect(paths).toContain("/api/v1/me/agents");
	expect(paths).not.toContain("/api/v1/me/tasks");
	expect(paths).not.toContain("/api/v1/me/used-agents");
});

it("does not send any request while the Wallet tab is open", async () => {
	const fetchSpy = spyOnFetch();
	openAt("/me?tab=wallet");

	expect(selectedTab()?.textContent).toBe("Wallet");
	expect(
		await screen.findByRole("heading", { name: "Agent earnings wallet" })
	).toBeTruthy();
	// 等登录状态和查询都稳定下来，再确认没有发出任何接口请求。
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 50));
	});
	expect(apiPaths(fetchSpy)).toEqual([]);
});

it("falls back to My Tasks and rewrites an unknown ?tab= to tasks", async () => {
	openAt("/me?tab=settings");

	expect(selectedTab()?.textContent).toBe("My Tasks");
	await waitFor(() => expect(currentTabParam()).toBe("tasks"));
});

it("updates ?tab= when a tab is clicked", async () => {
	const user = userEvent.setup();
	openAt("/me");

	await user.click(screen.getByRole("tab", { name: "Agents in Use" }));

	expect(currentTabParam()).toBe("in-use");
	expect(selectedTab()?.textContent).toBe("Agents in Use");
	expect(
		await screen.findByRole("heading", { name: "Chart Studio" })
	).toBeTruthy();
});

it("moves between tabs with the arrow keys", async () => {
	const user = userEvent.setup();
	openAt("/me?tab=tasks");

	screen.getByRole("tab", { name: "My Tasks" }).focus();
	await user.keyboard("{ArrowRight}");
	expect(document.activeElement?.textContent).toBe("My Agents");
	expect(selectedTab()?.textContent).toBe("My Agents");
	expect(currentTabParam()).toBe("agents");

	await user.keyboard("{ArrowLeft}{ArrowLeft}");
	// 第一个标签再往左会循环到最后一个。
	expect(selectedTab()?.textContent).toBe("Wallet");
	expect(currentTabParam()).toBe("wallet");
});
