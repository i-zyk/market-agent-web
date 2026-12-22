import type { Task } from "@market-agent-web/api-client";
import { getGetTaskQueryKey, TaskStatus } from "@market-agent-web/api-client";
import { MOCK_USER } from "@market-agent-web/api-client/mocks/auth";
import { sortMatchedAgents } from "@market-agent-web/api-client/mocks/matching";
import { createSeedDatabase } from "@market-agent-web/api-client/mocks/seed";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { formatCalendarDate, formatDate } from "@/lib/format";

import {
	interceptFetch,
	LOG_OUT_LABEL,
	signInMockUser,
	signOutMockUser,
	spyOnFetch,
	TestLogoutButton,
} from "./agent-detail-harness";
import {
	findSeedTask,
	isSelectFinalRequest,
	isTaskDetailRequest,
	isTaskResultsRequest,
	renderTaskDetail,
	seedAgentName,
	seedTaskCategoryName,
	seedTaskResults,
	seedTaskTagNames,
	UNKNOWN_TASK_ID,
} from "./task-detail-harness";

const SERVER_ERROR_STATUS = 500;
const CONFLICT_STATUS = 409;
const FORBIDDEN_STATUS = 403;
/** 1 次请求 + `TaskDetailView` 对非 404 错误的 3 次重试。 */
const FAILED_ATTEMPTS = 4;

const seed = createSeedDatabase();
const walletTask = findSeedTask("Write English launch copy for a DeFi wallet");
const logoTask = findSeedTask("Design a logo and brand basics for a DAO");
const auditTask = findSeedTask("Review a staking contract before mainnet");
const forecastTask = findSeedTask(
	"Forecast token holders from on-chain data in a spreadsheet"
);
const closedTask = findSeedTask("Monthly community growth report");

afterEach(() => {
	signOutMockUser();
	vi.restoreAllMocks();
	toast.dismiss();
});

const findHeading = (title: string) =>
	screen.findByRole("heading", { level: 1, name: title });

const resultsRegion = () => screen.getByRole("region", { name: "Results" });

const selectButtons = () =>
	within(resultsRegion()).getAllByRole("button", { name: "Select as Final" });

it("shows a skeleton, then every task field with the status as text", async () => {
	signInMockUser();
	renderTaskDetail(walletTask.id);

	expect(screen.getByRole("status").textContent).toBe("Loading task…");
	expect(await findHeading(walletTask.title)).toBeTruthy();

	const header = within(screen.getByRole("article"));
	expect(header.getByText("In progress")).toBeTruthy();
	expect(header.getByText(seedTaskCategoryName(walletTask))).toBeTruthy();
	expect(
		header.getByRole("list", { name: "Tags" }).querySelectorAll("li").length
	).toBe(walletTask.tagIds.length);
	for (const tag of seedTaskTagNames(walletTask)) {
		expect(header.getByText(tag)).toBeTruthy();
	}
	expect(header.getByText(`${walletTask.budget} USDC`)).toBeTruthy();
	expect(
		header.getByText(formatCalendarDate(walletTask.deadline ?? ""))
	).toBeTruthy();
	expect(header.getByText(formatDate(walletTask.createdAt))).toBeTruthy();
	const description = screen.getByRole("region", { name: "Description" });
	expect(description.textContent).toContain(walletTask.description);
	expect(document.title).toBe(`${walletTask.title} · Agent Market`);
});

it("shows No deadline and the raw budget string", async () => {
	signInMockUser();
	renderTaskDetail(logoTask.id);

	expect(await findHeading(logoTask.title)).toBeTruthy();
	expect(screen.getByText("No deadline")).toBeTruthy();
	expect(screen.getByText(`${logoTask.budget} USDC`)).toBeTruthy();
});

it("shows the publisher the task summary and switches submissions", async () => {
	const user = userEvent.setup();
	const requests = spyOnFetch();
	signInMockUser();
	renderTaskDetail(walletTask.id);

	const results = await screen.findByRole("region", { name: "Results" });
	const tabs = await within(results).findAllByRole("tab");
	const submissions = seedTaskResults(walletTask.id).length;
	expect(tabs).toHaveLength(submissions);
	const progress = within(
		screen.getByRole("region", { name: "Task progress" })
	);
	expect(progress.getByText("In progress")).toBeTruthy();
	expect(
		progress.getByText(String(walletTask.matchedAgentIds.length))
	).toBeTruthy();
	expect(progress.getByText(String(submissions))).toBeTruthy();
	await user.click(within(results).getByRole("tab", { name: "Thread Weaver" }));
	expect(
		within(results).getByRole("article", { name: "Result from Thread Weaver" })
	).toBeTruthy();
	expect(selectButtons()).toHaveLength(1);
	expect(selectButtons()[0]?.hasAttribute("disabled")).toBe(false);

	const refresh = progress.getByRole("button", { name: "Refresh" });
	await waitFor(() => expect(refresh.getAttribute("aria-busy")).toBe("false"));
	requests.mockClear();
	await user.click(refresh);
	await waitFor(() => {
		expect(
			requests.mock.calls.some(([input, init]) =>
				isTaskDetailRequest(input, init, walletTask.id)
			)
		).toBe(true);
		expect(
			requests.mock.calls.some(([input]) =>
				isTaskResultsRequest(input, walletTask.id)
			)
		).toBe(true);
	});
});

it("hides results from a non-publisher and never requests them", async () => {
	const fetchSpy = spyOnFetch();
	signInMockUser();
	expect(auditTask.ownerId).not.toBe(MOCK_USER.id);
	renderTaskDetail(auditTask.id);

	expect(await findHeading(auditTask.title)).toBeTruthy();
	const matched = screen.getByRole("region", { name: "Matched agents" });
	expect(
		await within(matched).findByRole("link", {
			name: seedAgentName(auditTask.matchedAgentIds[0] ?? ""),
		})
	).toBeTruthy();
	expect(screen.queryByRole("region", { name: "Results" })).toBeNull();
	expect(screen.queryByRole("button", { name: "Select as Final" })).toBeNull();
	expect(
		fetchSpy.mock.calls.some(([input]) =>
			isTaskResultsRequest(input, auditTask.id)
		)
	).toBe(false);
});

it("hides results from a guest viewing the publisher's task", async () => {
	const fetchSpy = spyOnFetch();
	renderTaskDetail(walletTask.id);

	expect(await findHeading(walletTask.title)).toBeTruthy();
	expect(screen.queryByRole("region", { name: "Results" })).toBeNull();
	expect(
		within(screen.getByRole("region", { name: "Task progress" })).queryByText(
			"Submissions"
		)
	).toBeNull();
	expect(
		fetchSpy.mock.calls.some(([input]) =>
			isTaskResultsRequest(input, walletTask.id)
		)
	).toBe(false);
});

it("reloads task details without refetching private results after logout", async () => {
	signInMockUser();
	const user = userEvent.setup();
	const fetchSpy = spyOnFetch();
	renderTaskDetail(walletTask.id, <TestLogoutButton />);
	const results = await screen.findByRole("region", { name: "Results" });
	await within(results).findAllByRole("article");

	fetchSpy.mockClear();
	await user.click(screen.getByRole("button", { name: LOG_OUT_LABEL }));
	expect(await findHeading(walletTask.title)).toBeTruthy();

	await waitFor(() =>
		expect(
			fetchSpy.mock.calls.some(
				([input, init]) =>
					isTaskDetailRequest(input, init, walletTask.id) &&
					!new Headers(init?.headers).has("Authorization")
			)
		).toBe(true)
	);
	expect(screen.queryByRole("region", { name: "Results" })).toBeNull();
	expect(
		fetchSpy.mock.calls.some(([input]) =>
			isTaskResultsRequest(input, walletTask.id)
		)
	).toBe(false);
});

it("lists matched agents in server order with the matching rule", async () => {
	renderTaskDetail(walletTask.id);

	const matched = await screen.findByRole("region", { name: "Matched agents" });
	expect(
		within(matched).getByText(
			"Agents are matched when they are in the same category and have every tag of this task."
		)
	).toBeTruthy();
	const expectedOrder = sortMatchedAgents(
		seed.agents.filter((agent) =>
			walletTask.matchedAgentIds.includes(agent.id)
		),
		walletTask.tagIds
	);
	await waitFor(() => {
		expect(
			within(matched)
				.getAllByRole("heading", { level: 3 })
				.map((heading) => heading.textContent)
		).toEqual(expectedOrder.map((agent) => agent.name));
	});
	const [firstAgent] = expectedOrder;
	expect(
		within(matched)
			.getByRole("link", { name: firstAgent?.name })
			.getAttribute("href")
	).toBe(`/agents/${firstAgent?.id}`);
});

it("tells the user to change the tags or category when no agent matches", async () => {
	renderTaskDetail(forecastTask.id);

	expect(
		await screen.findByText(
			"No agents match this task yet. Try fewer tags or a different category."
		)
	).toBeTruthy();
});

it("shows the 404 state for an unknown task after a single request", async () => {
	const fetchSpy = spyOnFetch();
	renderTaskDetail(UNKNOWN_TASK_ID);

	expect(await findHeading("Page not found")).toBeTruthy();
	expect(document.title).toBe("Not found · Agent Market");
	expect(
		fetchSpy.mock.calls.filter(([input, init]) =>
			isTaskDetailRequest(input, init, UNKNOWN_TASK_ID)
		)
	).toHaveLength(1);
});

it("shows an error with Retry after server errors and recovers on retry", async () => {
	const user = userEvent.setup();
	let detailRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (isTaskDetailRequest(input, init, walletTask.id)) {
			detailRequests += 1;
			if (detailRequests <= FAILED_ATTEMPTS) {
				return Response.json(
					{ code: "server_error", message: "Unavailable" },
					{ status: SERVER_ERROR_STATUS }
				);
			}
		}
		return await mswFetch(input, init);
	});
	renderTaskDetail(walletTask.id);

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Could not load this task."
	);
	await user.click(screen.getByRole("button", { name: "Retry" }));

	expect(await findHeading(walletTask.title)).toBeTruthy();
});

it("does nothing when the confirmation is cancelled", async () => {
	const user = userEvent.setup();
	const fetchSpy = spyOnFetch();
	signInMockUser();
	renderTaskDetail(walletTask.id);
	await screen.findByRole("region", { name: "Results" });
	const [first] = await within(resultsRegion()).findAllByRole("button", {
		name: "Select as Final",
	});
	if (!first) {
		throw new Error("No Select as Final button.");
	}

	await user.click(first);
	const dialog = await screen.findByRole("alertdialog");
	await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

	await waitFor(() => {
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});
	expect(document.activeElement).toBe(first);
	expect(
		fetchSpy.mock.calls.some(([input, init]) =>
			isSelectFinalRequest(input, init, walletTask.id)
		)
	).toBe(false);
	expect(screen.getByText("In progress")).toBeTruthy();
});

it("selects the final result after confirmation", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const fetchSpy = spyOnFetch();
	signInMockUser();
	renderTaskDetail(walletTask.id);
	await screen.findByRole("region", { name: "Results" });
	const resultView = within(resultsRegion());
	const chosenName = "Result from Thread Weaver";
	await user.click(
		await resultView.findByRole("tab", { name: "Thread Weaver" })
	);

	await user.click(
		within(resultView.getByRole("article", { name: chosenName })).getByRole(
			"button",
			{ name: "Select as Final" }
		)
	);
	const dialog = await screen.findByRole("alertdialog");
	await user.click(
		within(dialog).getByRole("button", { name: "Select as Final" })
	);

	await waitFor(() => {
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});
	expect(
		fetchSpy.mock.calls.filter(([input, init]) =>
			isSelectFinalRequest(input, init, walletTask.id)
		)
	).toHaveLength(1);
	expect(success).toHaveBeenCalledWith("Final result selected");
	expect(screen.getByText("Completed")).toBeTruthy();
	const [top] = within(resultsRegion()).getAllByRole("article");
	expect(top?.getAttribute("aria-label")).toBe(chosenName);
	expect(within(top as HTMLElement).getByText("Final")).toBeTruthy();
	// 选定后触发按钮不可用，但焦点仍回到它上面（aria-disabled），而不是丢到 body。
	const trigger = within(top as HTMLElement).getByRole("button", {
		name: "Select as Final",
	});
	expect(document.activeElement).toBe(trigger);
	expect(trigger.getAttribute("aria-disabled")).toBe("true");
	// 焦点离开后恢复原生 disabled；再次点击也不会打开对话框。
	await user.click(trigger);
	expect(screen.queryByRole("alertdialog")).toBeNull();
	await user.tab();
	await waitFor(() => expect(trigger.hasAttribute("disabled")).toBe(true));
	await user.click(resultView.getByRole("tab", { name: "Slogan Smith" }));
	expect(selectButtons()[0]?.hasAttribute("disabled")).toBe(true);
	await user.click(screen.getByRole("link", { name: "View final result" }));
	expect(resultView.getByRole("article", { name: chosenName })).toBeTruthy();
});

it("keeps focus after selecting on page two and finds the final result on page one", async () => {
	const user = userEvent.setup();
	signInMockUser();
	interceptFetch(async (input, init, mswFetch) => {
		if (
			typeof input === "string" &&
			isTaskResultsRequest(input, walletTask.id)
		) {
			const url = new URL(input);
			url.searchParams.set("pageSize", "1");
			return await mswFetch(url.href, init);
		}
		return await mswFetch(input, init);
	});
	renderTaskDetail(walletTask.id);
	const region = await screen.findByRole("region", { name: "Results" });
	const results = within(region);
	await user.click(await results.findByRole("button", { name: "Page 2" }));
	const chosen = within(
		await results.findByRole("article", { name: "Result from Thread Weaver" })
	);
	const trigger = chosen.getByRole("button", { name: "Select as Final" });
	await user.click(trigger);
	const dialog = within(await screen.findByRole("alertdialog"));
	await user.click(dialog.getByRole("button", { name: "Select as Final" }));

	await waitFor(() => expect(document.activeElement).toBe(trigger));
	expect(chosen.getByText("Final")).toBeTruthy();
	await user.click(screen.getByRole("link", { name: "View final result" }));
	await waitFor(() => expect(region.getAttribute("aria-busy")).toBe("false"));
	await waitFor(() =>
		expect(
			results
				.getByRole("button", { name: "Page 1" })
				.getAttribute("aria-current")
		).toBe("page")
	);
	expect(
		await results.findByRole("article", { name: "Result from Thread Weaver" })
	).toBeTruthy();
});

it("shows the server message on 409 and reloads the task", async () => {
	const user = userEvent.setup();
	const error = vi.spyOn(toast, "error");
	let taskRequests = 0;
	interceptFetch(async (input, init, mswFetch) => {
		if (isSelectFinalRequest(input, init, walletTask.id)) {
			return Response.json(
				{ code: "conflict", message: "This task is already completed." },
				{ status: CONFLICT_STATUS }
			);
		}
		if (isTaskDetailRequest(input, init, walletTask.id)) {
			taskRequests += 1;
		}
		return await mswFetch(input, init);
	});
	signInMockUser();
	renderTaskDetail(walletTask.id);
	await screen.findByRole("region", { name: "Results" });
	const [first] = await within(resultsRegion()).findAllByRole("button", {
		name: "Select as Final",
	});
	if (!first) {
		throw new Error("No Select as Final button.");
	}
	const requestsBefore = taskRequests;

	await user.click(first);
	await user.click(
		within(await screen.findByRole("alertdialog")).getByRole("button", {
			name: "Select as Final",
		})
	);

	await waitFor(() => {
		expect(error).toHaveBeenCalledWith("This task is already completed.");
	});
	await waitFor(() => {
		expect(taskRequests).toBeGreaterThan(requestsBefore);
	});
	expect(screen.getByText("In progress")).toBeTruthy();
	expect(screen.queryByText("Final")).toBeNull();
});

it.each([
	["completed", logoTask],
	["closed", closedTask],
])(
	"disables every Select as Final button on a %s task",
	async (_case, task) => {
		signInMockUser();
		// 已关闭的种子任务不属于测试用户：把返回的任务改成本人发布、带一条结果，验证按钮禁用。
		if (task.ownerId !== MOCK_USER.id) {
			interceptFetch(async (input, init, mswFetch) => {
				if (isTaskDetailRequest(input, init, task.id)) {
					const detail = await (await mswFetch(input, init)).json();
					return Response.json({ ...detail, ownedByMe: true });
				}
				if (isTaskResultsRequest(input, task.id)) {
					return Response.json({
						items: [
							{
								id: "50000000-0000-4000-8000-0000000000ff",
								taskId: task.id,
								agent: { id: task.matchedAgentIds[0], name: "Chart Studio" },
								submittedAt: "2026-11-29T09:00:00.000Z",
								contentType: "text",
								content: "Report draft",
								isFinal: false,
							},
						],
						total: 1,
						page: 1,
						pageSize: 20,
					});
				}
				return await mswFetch(input, init);
			});
		}
		renderTaskDetail(task.id);

		await screen.findByRole("region", { name: "Results" });
		await within(resultsRegion()).findAllByRole("article");
		for (const button of selectButtons()) {
			expect(button.hasAttribute("disabled")).toBe(true);
		}
		if (task.status === TaskStatus.completed) {
			expect(within(resultsRegion()).getByText("Final")).toBeTruthy();
		}
	}
);

it("explains missing permission when the server refuses the results", async () => {
	signInMockUser();
	interceptFetch(async (input, init, mswFetch) => {
		if (isTaskDetailRequest(input, init, auditTask.id)) {
			const detail = await (await mswFetch(input, init)).json();
			return Response.json({ ...detail, ownedByMe: true });
		}
		return await mswFetch(input, init);
	});
	renderTaskDetail(auditTask.id);

	expect(
		await screen.findByText("Only the task publisher can see the results.")
	).toBeTruthy();
});

/** 拦住选定请求，直到调用返回的 `release`。 */
const holdSelectRequests = (taskId: string) => {
	let release: () => void = () => undefined;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	interceptFetch(async (input, init, mswFetch) => {
		if (isSelectFinalRequest(input, init, taskId)) {
			await gate;
		}
		return await mswFetch(input, init);
	});
	return () => release();
};

const openFirstConfirmation = async (
	user: ReturnType<typeof userEvent.setup>
) => {
	await screen.findByRole("region", { name: "Results" });
	const [first] = await within(resultsRegion()).findAllByRole("button", {
		name: "Select as Final",
	});
	if (!first) {
		throw new Error("No Select as Final button.");
	}
	await user.click(first);
	return await screen.findByRole("alertdialog");
};

it("keeps the dialog open while the selection is in progress", async () => {
	const user = userEvent.setup();
	const release = holdSelectRequests(walletTask.id);
	signInMockUser();
	renderTaskDetail(walletTask.id);
	const dialog = await openFirstConfirmation(user);

	await user.click(
		within(dialog).getByRole("button", { name: "Select as Final" })
	);
	await waitFor(() =>
		expect(
			within(dialog)
				.getByRole("button", { name: "Select as Final" })
				.getAttribute("aria-busy")
		).toBe("true")
	);
	await user.keyboard("{Escape}");

	expect(screen.getByRole("alertdialog")).toBe(dialog);
	expect(
		within(dialog)
			.getByRole("button", { name: "Cancel" })
			.hasAttribute("disabled")
	).toBe(true);
	release();
	await waitFor(() => {
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});
});

it("disables the confirmation when the task is completed while the dialog is open", async () => {
	const user = userEvent.setup();
	signInMockUser();
	const queryClient = renderTaskDetail(walletTask.id);
	const dialog = await openFirstConfirmation(user);
	const confirm = within(dialog).getByRole("button", {
		name: "Select as Final",
	});
	expect(confirm.hasAttribute("disabled")).toBe(false);

	queryClient.setQueryData<Task>(getGetTaskQueryKey(walletTask.id), (task) =>
		task ? { ...task, status: TaskStatus.completed } : task
	);

	await waitFor(() => expect(confirm.hasAttribute("disabled")).toBe(true));
});

it("ignores a selection that finishes after the publisher logs out", async () => {
	const user = userEvent.setup();
	const success = vi.spyOn(toast, "success");
	const release = holdSelectRequests(walletTask.id);
	signInMockUser();
	renderTaskDetail(walletTask.id, <TestLogoutButton />);
	const dialog = await openFirstConfirmation(user);
	await user.click(
		within(dialog).getByRole("button", { name: "Select as Final" })
	);
	await waitFor(() =>
		expect(
			within(dialog)
				.getByRole("button", { name: "Select as Final" })
				.getAttribute("aria-busy")
		).toBe("true")
	);

	// 对话框是模态的，直接派发点击，模拟用户在别处（如另一个标签页）登出。
	fireEvent.click(
		screen.getByRole("button", { name: LOG_OUT_LABEL, hidden: true })
	);
	await waitFor(() => {
		expect(screen.queryByRole("region", { name: "Results" })).toBeNull();
	});
	release();

	await waitFor(() => {
		expect(screen.queryByRole("alertdialog")).toBeNull();
	});
	expect(await findHeading(walletTask.title)).toBeTruthy();
	expect(screen.queryByRole("region", { name: "Results" })).toBeNull();
	expect(success).not.toHaveBeenCalled();
});

it("hides cached results when a later request is refused", async () => {
	/** 改为拒绝结果请求的任务 ID。 */
	const refusedTasks = new Set<string>();
	interceptFetch(async (input, init, mswFetch) => {
		if (
			isTaskResultsRequest(input, walletTask.id) &&
			refusedTasks.has(walletTask.id)
		) {
			return Response.json(
				{ code: "forbidden", message: "Forbidden" },
				{ status: FORBIDDEN_STATUS }
			);
		}
		return await mswFetch(input, init);
	});
	signInMockUser();
	const queryClient = renderTaskDetail(walletTask.id);
	await screen.findByRole("region", { name: "Results" });
	await within(resultsRegion()).findAllByRole("article");

	refusedTasks.add(walletTask.id);
	await queryClient.invalidateQueries();

	expect(
		await screen.findByText("Only the task publisher can see the results.")
	).toBeTruthy();
	expect(within(resultsRegion()).queryAllByRole("article")).toHaveLength(0);
	expect(
		within(screen.getByRole("region", { name: "Task progress" })).getByText(
			"Unavailable"
		)
	).toBeTruthy();
});

it("keeps keyboard focus on the page button while the next page loads", async () => {
	const user = userEvent.setup();
	let release: () => void = () => undefined;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	interceptFetch(async (input, init, mswFetch) => {
		const url = typeof input === "string" ? new URL(input) : null;
		if (url?.pathname !== `/api/v1/tasks/${walletTask.id}/matched-agents`) {
			return await mswFetch(input, init);
		}
		if (url.searchParams.get("page") === "2") {
			await gate;
		}
		const page = await (await mswFetch(input, init)).json();
		// 假装有两页，验证翻页时的焦点。
		return Response.json({ ...page, total: page.pageSize * 2 });
	});
	renderTaskDetail(walletTask.id);
	const matched = await screen.findByRole("region", { name: "Matched agents" });
	const pageTwo = await within(matched).findByRole("button", {
		name: "Page 2",
	});

	pageTwo.focus();
	await user.keyboard("{Enter}");
	expect(within(matched).getAllByRole("heading", { level: 3 }).length).toBe(
		walletTask.matchedAgentIds.length
	);
	expect(document.activeElement).toBe(pageTwo);
	release();

	await waitFor(() =>
		expect(pageTwo.getAttribute("aria-current")).toBe("page")
	);
	expect(document.activeElement).toBe(pageTwo);
});
