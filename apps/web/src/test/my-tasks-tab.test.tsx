import { MOCK_USER } from "@market-agent-web/api-client/mocks/auth";
import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { MyTasksTab } from "@/components/me/my-tasks-tab";
import { formatDate } from "@/lib/format";
import { messages } from "@/messages/en";

import {
	interceptFetch,
	signInMockUser,
	signOutMockUser,
	spyOnFetch,
} from "./agent-detail-harness";
import {
	describeRequest,
	findListItem,
	jsonResponse,
	renderWithSession,
	serverError,
} from "./user-center-harness";

const MY_TASKS_PATH = "/api/v1/me/tasks";

const seed = createSeedDatabase();
const myTasks = seed.tasks
	.filter(({ ownerId }) => ownerId === MOCK_USER.id)
	.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
const othersTask = seed.tasks.find(({ ownerId }) => ownerId !== MOCK_USER.id);

afterEach(() => {
	signOutMockUser();
	vi.restoreAllMocks();
});

const renderTab = () => {
	signInMockUser();
	renderWithSession(<MyTasksTab />);
};

const taskList = () => screen.getByRole("list", { name: "Your tasks" });

const myTaskRequests = (fetchSpy: ReturnType<typeof spyOnFetch>): URL[] =>
	fetchSpy.mock.calls.flatMap(([input, init]) => {
		const request = describeRequest(input, init);
		return request?.path === MY_TASKS_PATH ? [request.url] : [];
	});

const chooseStatus = async (
	user: ReturnType<typeof userEvent.setup>,
	label: string
) => {
	await user.click(screen.getByRole("combobox", { name: "Status" }));
	await user.click(await screen.findByRole("option", { name: label }));
};

it("lists only my tasks, newest first, with status, budget and date", async () => {
	renderTab();

	expect(screen.getByRole("status").textContent).toBe("Loading your tasks…");
	const [first] = myTasks;
	if (!(first && othersTask)) {
		throw new Error("The mock seed needs tasks from me and from others.");
	}
	const row = within(await findListItem(first.title));
	const titles = within(taskList())
		.getAllByRole("heading")
		.map((heading) => heading.textContent);
	expect(titles).toEqual(myTasks.map(({ title }) => title));
	expect(screen.queryByText(othersTask.title)).toBeNull();

	expect(
		row.getByRole("link", { name: first.title }).getAttribute("href")
	).toBe(`/tasks/${first.id}`);
	expect(row.getByText(messages.taskStatus[first.status])).toBeTruthy();
	expect(row.getByText(`${first.budget} USDC`)).toBeTruthy();
	expect(row.getByText(formatDate(first.createdAt))).toBeTruthy();
});

it("sends the chosen status and shows only tasks with that status", async () => {
	const user = userEvent.setup();
	const fetchSpy = spyOnFetch();
	renderTab();
	await findListItem(myTasks[0]?.title ?? "");

	await chooseStatus(user, "Completed");

	await waitFor(() =>
		expect(within(taskList()).getAllByRole("heading")).toHaveLength(1)
	);
	const completed = myTasks.find(({ status }) => status === "completed");
	expect(
		within(taskList()).getByRole("heading", { name: completed?.title })
	).toBeTruthy();
	const last = myTaskRequests(fetchSpy).at(-1);
	expect(last?.searchParams.get("status")).toBe("completed");
	expect(last?.searchParams.get("page")).toBe("1");
	expect(last?.searchParams.get("pageSize")).toBe("20");

	await chooseStatus(user, "All");
	await waitFor(() =>
		expect(within(taskList()).getAllByRole("heading")).toHaveLength(
			myTasks.length
		)
	);
	expect(myTaskRequests(fetchSpy).at(-1)?.searchParams.has("status")).toBe(
		false
	);
});

it("tells apart no tasks with a status from no tasks at all", async () => {
	const user = userEvent.setup();
	renderTab();
	await findListItem(myTasks[0]?.title ?? "");

	await chooseStatus(user, "Closed");

	expect(
		await screen.findByText('You have no tasks with the status "Closed".')
	).toBeTruthy();
	expect(screen.getByRole("link", { name: "Post a Task" })).toBeTruthy();
	await user.click(screen.getByRole("button", { name: "Show all tasks" }));
	await waitFor(() =>
		expect(within(taskList()).getAllByRole("heading")).toHaveLength(
			myTasks.length
		)
	);
	expect(
		screen.getByRole("combobox", { name: "Status" }).textContent
	).toContain("All");
});

it("shows an empty state with a Post a Task link when I have no tasks", async () => {
	interceptFetch((input, init, mswFetch) =>
		describeRequest(input, init)?.path === MY_TASKS_PATH
			? Promise.resolve(
					jsonResponse({ items: [], total: 0, page: 1, pageSize: 20 })
				)
			: mswFetch(input, init)
	);
	renderTab();

	expect(
		await screen.findByText("You haven't posted any tasks yet.")
	).toBeTruthy();
	expect(
		screen.getByRole("link", { name: "Post a Task" }).getAttribute("href")
	).toBe("/tasks/new");
});

it("shows an error with Retry when loading fails, then loads on retry", async () => {
	const user = userEvent.setup();
	const shouldFail = vi.fn(() => true);
	interceptFetch((input, init, mswFetch) =>
		shouldFail() && describeRequest(input, init)?.path === MY_TASKS_PATH
			? Promise.resolve(serverError())
			: mswFetch(input, init)
	);
	renderTab();

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Could not load your tasks."
	);
	shouldFail.mockReturnValue(false);
	await user.click(screen.getByRole("button", { name: "Retry" }));
	expect(await findListItem(myTasks[0]?.title ?? "")).toBeTruthy();
});

it("pages through more than 20 tasks", async () => {
	const user = userEvent.setup();
	const PAGE_SIZE = 20;
	const TOTAL = 25;
	interceptFetch((input, init, mswFetch) => {
		const request = describeRequest(input, init);
		if (request?.path !== MY_TASKS_PATH) {
			return mswFetch(input, init);
		}
		const page = Number(request.url.searchParams.get("page"));
		const [template] = myTasks;
		const count = page === 1 ? PAGE_SIZE : TOTAL - PAGE_SIZE;
		const items = Array.from({ length: count }, (_, index) => ({
			...template,
			id: `00000000-0000-4000-8000-${String((page - 1) * PAGE_SIZE + index).padStart(12, "0")}`,
			title: `Task ${(page - 1) * PAGE_SIZE + index + 1}`,
			category: { id: template?.categoryId, name: "Copywriting" },
			tags: [],
			ownedByMe: true,
		}));
		return Promise.resolve(
			jsonResponse({ items, total: TOTAL, page, pageSize: PAGE_SIZE })
		);
	});
	renderTab();

	await findListItem("Task 1");
	expect(within(taskList()).getAllByRole("heading")).toHaveLength(PAGE_SIZE);
	await user.click(screen.getByRole("button", { name: "Page 2" }));
	expect(await findListItem("Task 21")).toBeTruthy();
	expect(within(taskList()).getAllByRole("heading")).toHaveLength(
		TOTAL - PAGE_SIZE
	);
});
