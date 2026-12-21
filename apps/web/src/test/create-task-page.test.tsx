import type { Task } from "@market-agent-web/api-client";
import {
	getGetTaskQueryKey,
	getListMyTasksQueryKey,
} from "@market-agent-web/api-client";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { CreateTaskPage } from "@/components/task/create-task-page";
import { getLocalToday } from "@/lib/date";

import {
	interceptFetch,
	signInMockUser,
	signOutMockUser,
} from "./agent-detail-harness";
import type { User } from "./agent-form-harness";
import { chooseCategory, field, renderWithAuth } from "./agent-form-harness";
import { findSeedTask, isTaskDetailRequest } from "./task-detail-harness";

const router = vi.hoisted(() => ({
	push: vi.fn(),
	search: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => router,
	useSearchParams: () => router.search,
}));

const CREATE_PATH = "/api/v1/tasks";
const BAD_REQUEST_STATUS = 400;
const SERVER_ERROR_STATUS = 500;
const TASK_DETAIL_PATH = /^\/tasks\/[0-9a-f-]{36}$/u;
const DAY_MS = 86_400_000;
const ESCROW_NOTE = /only recorded\. No funds are held in escrow/u;

const isCreateRequest = (
	input: RequestInfo | URL,
	init: RequestInit | undefined
): boolean =>
	typeof input === "string" &&
	new URL(input).pathname === CREATE_PATH &&
	init?.method === "POST";

interface TaskFormInput {
	budget: string;
	category: string;
	deadline?: string;
	description: string;
	tags: string[];
	title: string;
}

const VALID_INPUT: TaskFormInput = {
	title: "Write launch copy for our wallet",
	category: "Copywriting",
	tags: ["Marketing Copy", "English"],
	description: "Write a launch thread and a landing page hero for our wallet.",
	budget: "120.50",
};

beforeEach(() => {
	signInMockUser();
});

afterEach(() => {
	signOutMockUser();
	router.push.mockReset();
	router.search.delete("fromTask");
	vi.restoreAllMocks();
});

const submitButton = () => screen.getByRole("button", { name: "Post task" });
const budgetInput = () => field("Budget") as HTMLInputElement;
const deadlineInput = () =>
	screen.getByLabelText("Deadline (optional)") as HTMLInputElement;
const tagButton = (name: string) =>
	within(screen.getByRole("group", { name: "Tags" })).getByRole("button", {
		name,
	});

const renderCreatePage = async () => {
	const queryClient = renderWithAuth(<CreateTaskPage />);
	await screen.findByRole("heading", { level: 1, name: "Post a Task" });
	await screen.findByRole("combobox", { name: "Category" });
	return queryClient;
};

/** 按顺序逐个点选 Tag（每次点击都要等上一次的状态更新完成）。 */
const clickTags = async (
	user: User,
	tags: readonly string[]
): Promise<void> => {
	const [first, ...rest] = tags;
	if (first === undefined) {
		return;
	}
	await user.click(tagButton(first));
	await clickTags(user, rest);
};

const fillTaskForm = async (user: User, input: TaskFormInput) => {
	await user.type(field("Title"), input.title);
	await chooseCategory(user, input.category);
	await clickTags(user, input.tags);
	await user.type(field("Task description"), input.description);
	await user.type(budgetInput(), input.budget);
	if (input.deadline) {
		await user.type(deadlineInput(), input.deadline);
	}
};

const createRequestBody = (
	fetchSpy: ReturnType<typeof interceptFetch>
): Record<string, unknown> => {
	const call = fetchSpy.mock.calls.find(([input, init]) =>
		isCreateRequest(input, init)
	);
	return JSON.parse(String(call?.[1]?.body));
};

const dayOffset = (days: number): string =>
	getLocalToday(new Date(Date.now() + days * DAY_MS));

it("shows every field with a visible label, required marks and the budget note", async () => {
	await renderCreatePage();

	for (const name of ["Title", "Task description", "Budget"]) {
		const control = field(name);
		expect(control.getAttribute("aria-required")).toBe("true");
		expect(document.querySelector(`label[for="${control.id}"]`)).toBeTruthy();
	}
	expect(
		screen
			.getByRole("combobox", { name: "Category" })
			.getAttribute("aria-required")
	).toBe("true");
	expect(screen.getByRole("group", { name: "Tags" })).toBeTruthy();

	const deadline = deadlineInput();
	expect(deadline.type).toBe("date");
	expect(deadline.min).toBe(getLocalToday());
	expect(deadline.getAttribute("aria-required")).toBeNull();

	const budget = budgetInput();
	expect(budget.inputMode).toBe("decimal");
	expect(screen.getByText("USDC")).toBeTruthy();
	const describedBy = budget.getAttribute("aria-describedby") ?? "";
	expect(document.querySelector(`[id="${describedBy}"]`)?.textContent).toMatch(
		ESCROW_NOTE
	);
	expect(screen.getByText("0 / 5000")).toBeTruthy();
	// 未选分类和 Tag 时不显示匹配数量。
	expect(screen.getByRole("status").textContent).toBe("");
});

it("lists tags of the chosen category, clears them on a new category and stops at 5", async () => {
	const user = userEvent.setup();
	await renderCreatePage();

	await chooseCategory(user, "Copywriting");
	await clickTags(user, [
		"Marketing Copy",
		"SEO",
		"Email",
		"English",
		"Chinese",
	]);
	expect(screen.getByText("5 / 5 selected")).toBeTruthy();
	expect((tagButton("Translation") as HTMLButtonElement).disabled).toBe(true);
	expect((tagButton("SEO") as HTMLButtonElement).disabled).toBe(false);

	await chooseCategory(user, "Design");
	expect(screen.getByText("0 / 5 selected")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "SEO" })).toBeNull();
	expect(tagButton("Logo")).toBeTruthy();
});

it("shows the number of matching agents once a category and a tag are chosen", async () => {
	const user = userEvent.setup();
	await renderCreatePage();

	await chooseCategory(user, "Copywriting");
	await clickTags(user, ["Marketing Copy", "English"]);

	await waitFor(() =>
		expect(screen.getByRole("status").textContent).toContain("4 agents match")
	);
});

it("clears an expired deadline when prefilling an owned task", async () => {
	const task = findSeedTask(
		"Forecast token holders from on-chain data in a spreadsheet"
	);
	router.search.set("fromTask", task.id);
	interceptFetch(async (input, init, mswFetch) => {
		const response = await mswFetch(input, init);
		if (isTaskDetailRequest(input, init, task.id)) {
			const original: Task = await response.json();
			return Response.json({ ...original, deadline: dayOffset(-1) });
		}
		return response;
	});
	await renderCreatePage();

	expect(
		await screen.findByText(
			"The original deadline has passed. You can set a new deadline."
		)
	).toBeTruthy();
	expect((field("Title") as HTMLInputElement).value).toBe(task.title);
	expect(deadlineInput().value).toBe("");
	expect(tagButton("Forecasting").getAttribute("aria-pressed")).toBe("true");
});

it("does not prefill a task owned by someone else", async () => {
	const task = findSeedTask("Review a staking contract before mainnet");
	router.search.set("fromTask", task.id);
	renderWithAuth(<CreateTaskPage />);

	expect((await screen.findByRole("alert")).textContent).toContain(
		"You can repost your own tasks."
	);
	expect(screen.queryByLabelText("Title")).toBeNull();
	expect(
		screen.getByRole("link", { name: "Start a new task" }).getAttribute("href")
	).toBe("/tasks/new");
});

it("shows every error and focuses the first invalid field when submitting an empty form", async () => {
	const user = userEvent.setup();
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	await renderCreatePage();

	await user.click(submitButton());

	const title = field("Title");
	await waitFor(() => expect(document.activeElement).toBe(title));
	expect(title.getAttribute("aria-invalid")).toBe("true");
	expect(screen.getByText("Title is required.")).toBeTruthy();
	expect(screen.getByText("Select a category.")).toBeTruthy();
	expect(screen.getByText("Select 1–5 tags.")).toBeTruthy();
	expect(screen.getByText("Task description is required.")).toBeTruthy();
	expect(screen.getByText("Budget is required.")).toBeTruthy();
	expect(deadlineInput().getAttribute("aria-invalid")).toBeNull();
	expect(
		fetchSpy.mock.calls.some(([input, init]) => isCreateRequest(input, init))
	).toBe(false);

	await user.type(title, "Valid title");
	expect(title.getAttribute("aria-invalid")).toBeNull();
});

it("validates the budget and the deadline next to the fields", async () => {
	const user = userEvent.setup();
	await renderCreatePage();

	const budget = budgetInput();
	await user.type(budget, "1.234");
	await user.tab();
	expect(budget.getAttribute("aria-invalid")).toBe("true");
	expect(
		screen.getByText(
			"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places."
		)
	).toBeTruthy();
	await user.clear(budget);
	await user.type(budget, "0");
	await user.tab();
	expect(screen.getByText("Budget must be greater than 0.")).toBeTruthy();

	const deadline = deadlineInput();
	await user.type(deadline, dayOffset(-1));
	await user.tab();
	expect(deadline.getAttribute("aria-invalid")).toBe("true");
	expect(
		screen.getByText("The deadline cannot be earlier than today.")
	).toBeTruthy();
	await user.clear(deadline);
	await user.type(deadline, getLocalToday());
	await user.tab();
	expect(deadline.getAttribute("aria-invalid")).toBeNull();
});

it("posts the task without an empty deadline, then opens its details", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	const queryClient = await renderCreatePage();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");

	await fillTaskForm(user, {
		...VALID_INPUT,
		title: `  ${VALID_INPUT.title} `,
	});
	await user.click(submitButton());

	await waitFor(() => expect(router.push).toHaveBeenCalledOnce());
	const body = createRequestBody(fetchSpy);
	expect(body).toMatchObject({
		title: VALID_INPUT.title,
		description: VALID_INPUT.description,
		budget: VALID_INPUT.budget,
	});
	expect(body.tagIds).toHaveLength(2);
	expect("deadline" in body).toBe(false);
	expect(success).toHaveBeenCalledWith("Task posted");

	const [href] = router.push.mock.calls[0] ?? [];
	expect(href).toMatch(TASK_DETAIL_PATH);
	const taskId = String(href).split("/").at(-1) ?? "";
	const cached = queryClient.getQueryData<Task>(getGetTaskQueryKey(taskId));
	expect(cached?.title).toBe(VALID_INPUT.title);
	expect(cached?.ownedByMe).toBe(true);
	expect(invalidate).toHaveBeenCalledWith({
		queryKey: getListMyTasksQueryKey(),
	});
});

it("sends the chosen deadline as YYYY-MM-DD", async () => {
	const user = userEvent.setup();
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	await renderCreatePage();
	const deadline = dayOffset(1);

	await fillTaskForm(user, { ...VALID_INPUT, deadline });
	await user.click(submitButton());

	await waitFor(() => expect(router.push).toHaveBeenCalledOnce());
	expect(createRequestBody(fetchSpy).deadline).toBe(deadline);
});

it("shows backend field errors next to the fields", async () => {
	const user = userEvent.setup();
	const showError = vi.spyOn(toast, "error");
	interceptFetch((input, init, mswFetch) => {
		if (isCreateRequest(input, init)) {
			return Promise.resolve(
				Response.json(
					{
						code: "validation_failed",
						message: "Invalid input",
						fieldErrors: [
							{ field: "budget", message: "Budget is too large." },
							{ field: "unknownField", message: "Something else is wrong." },
						],
					},
					{ status: BAD_REQUEST_STATUS }
				)
			);
		}
		return mswFetch(input, init);
	});
	await renderCreatePage();

	await fillTaskForm(user, VALID_INPUT);
	await user.click(submitButton());

	const budget = budgetInput();
	await waitFor(() => expect(budget.getAttribute("aria-invalid")).toBe("true"));
	expect(document.activeElement).toBe(budget);
	expect(screen.getByText("Budget is too large.")).toBeTruthy();
	expect(showError).toHaveBeenCalledWith("Something else is wrong.");
	expect(router.push).not.toHaveBeenCalled();

	await user.clear(budget);
	await user.type(budget, "120");
	expect(budget.getAttribute("aria-invalid")).toBeNull();
});

it("keeps the input and shows a toast when the server fails", async () => {
	const user = userEvent.setup();
	const showError = vi.spyOn(toast, "error");
	interceptFetch((input, init, mswFetch) => {
		if (isCreateRequest(input, init)) {
			return Promise.resolve(
				Response.json(
					{ code: "server_error", message: "Service unavailable" },
					{ status: SERVER_ERROR_STATUS }
				)
			);
		}
		return mswFetch(input, init);
	});
	await renderCreatePage();

	await fillTaskForm(user, VALID_INPUT);
	await user.click(submitButton());

	await waitFor(() =>
		expect(showError).toHaveBeenCalledWith("Service unavailable")
	);
	expect((field("Title") as HTMLInputElement).value).toBe(VALID_INPUT.title);
	expect(budgetInput().value).toBe(VALID_INPUT.budget);
	expect(tagButton("English").getAttribute("aria-pressed")).toBe("true");
	expect((submitButton() as HTMLButtonElement).disabled).toBe(false);
	expect(router.push).not.toHaveBeenCalled();
});

it("disables the submit button while the task is being posted", async () => {
	const user = userEvent.setup();
	let release: () => void = () => undefined;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	let createRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (isCreateRequest(input, init)) {
			createRequests += 1;
			await gate;
		}
		return mswFetch(input, init);
	});
	await renderCreatePage();

	await fillTaskForm(user, VALID_INPUT);
	await user.click(submitButton());

	const posting = await screen.findByRole("button", { name: "Posting…" });
	expect((posting as HTMLButtonElement).disabled).toBe(true);
	expect(posting.getAttribute("aria-busy")).toBe("true");
	await user.click(posting);
	release();

	await waitFor(() => expect(router.push).toHaveBeenCalledOnce());
	expect(createRequests).toBe(1);
});

it("rejects a partly entered deadline instead of posting without one", async () => {
	const user = userEvent.setup();
	const fetchSpy = interceptFetch((input, init, mswFetch) =>
		mswFetch(input, init)
	);
	await renderCreatePage();
	await fillTaskForm(user, VALID_INPUT);
	// 浏览器里只填了部分日期：值为空字符串，`validity.badInput` 为 true（jsdom 不支持，手动模拟）。
	const deadline = deadlineInput();
	const validity = { badInput: true };
	Object.defineProperty(deadline, "validity", { get: () => validity });

	await user.click(submitButton());

	await waitFor(() => expect(document.activeElement).toBe(deadline));
	expect(deadline.getAttribute("aria-invalid")).toBe("true");
	expect(screen.getByText("Enter a valid date.")).toBeTruthy();
	expect(
		fetchSpy.mock.calls.some(([input, init]) => isCreateRequest(input, init))
	).toBe(false);

	// 补全日期后错误消失，可以提交。
	validity.badInput = false;
	await user.type(deadline, dayOffset(1));
	expect(deadline.getAttribute("aria-invalid")).toBeNull();
	await user.click(submitButton());
	await waitFor(() => expect(router.push).toHaveBeenCalledOnce());
	expect(createRequestBody(fetchSpy).deadline).toBe(dayOffset(1));
});

it("does not put a backend error on a field changed while the task was being posted", async () => {
	const user = userEvent.setup();
	const showError = vi.spyOn(toast, "error");
	const { promise: gate, resolve: release } = Promise.withResolvers<void>();
	let createRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (!isCreateRequest(input, init)) {
			return mswFetch(input, init);
		}
		createRequests += 1;
		if (createRequests > 1) {
			return mswFetch(input, init);
		}
		await gate;
		return Response.json(
			{
				code: "validation_failed",
				message: "Invalid input",
				fieldErrors: [{ field: "budget", message: "Budget is too large." }],
			},
			{ status: BAD_REQUEST_STATUS }
		);
	});
	await renderCreatePage();
	await fillTaskForm(user, VALID_INPUT);
	await user.click(submitButton());
	await screen.findByRole("button", { name: "Posting…" });

	const budget = budgetInput();
	await user.clear(budget);
	await user.type(budget, "99");
	release();

	await waitFor(() => expect(showError).toHaveBeenCalledWith("Invalid input"));
	expect(budget.getAttribute("aria-invalid")).toBeNull();
	expect(screen.queryByText("Budget is too large.")).toBeNull();

	// 新值没有被旧错误挡住，可以直接再次提交。
	await user.click(submitButton());
	await waitFor(() => expect(router.push).toHaveBeenCalledOnce());
	expect(createRequests).toBe(2);
});
