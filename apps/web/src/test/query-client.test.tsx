import { useGetAgent } from "@market-agent-web/api-client";
import { ApiError } from "@market-agent-web/api-client/api-error";
import type { QueryClient } from "@tanstack/react-query";
import {
	QueryClientProvider,
	QueryObserver,
	useQuery,
} from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { Toaster, toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { makeQueryClient } from "@/lib/query-client";

const SERVER_ERROR_MESSAGE = "Service unavailable";
const UNKNOWN_AGENT_ID = "00000000-0000-4000-8000-000000000000";

afterEach(() => {
	vi.restoreAllMocks();
	// sonner 的 toast 状态是模块级的，新挂载的 Toaster 会重放仍未关闭的 toast，测试之间要清掉。
	toast.dismiss();
});

const renderWithClient = (queryClient: QueryClient, children: ReactNode) =>
	render(
		<QueryClientProvider client={queryClient}>
			{children}
			<Toaster />
		</QueryClientProvider>
	);

const ServerDataView = ({ queryFn }: { queryFn: () => Promise<string> }) => {
	const { data, isError } = useQuery({
		queryKey: ["server-data"],
		queryFn,
		retry: false,
	});
	if (isError) {
		return <p>Request failed</p>;
	}
	return <p>{data ?? "Loading"}</p>;
};

const UnknownAgentView = () => {
	const { error } = useGetAgent(UNKNOWN_AGENT_ID, {
		query: { retry: false },
	});
	return (
		<p>{error ? `Agent unavailable: ${error.status}` : "Loading agent"}</p>
	);
};

const SkippedToastView = () => {
	const { isError } = useQuery({
		queryKey: ["skipped-toast"],
		queryFn: () =>
			Promise.reject(
				new ApiError({
					status: 500,
					code: "internal_error",
					message: SERVER_ERROR_MESSAGE,
				})
			),
		retry: false,
		meta: { skipGlobalErrorToast: true },
	});
	return <p>{isError ? "Count unavailable" : "Loading count"}</p>;
};

it("shows an error toast for a failed query and refetches it from Retry", async () => {
	const user = userEvent.setup();
	const queryFn = vi
		.fn<() => Promise<string>>()
		.mockRejectedValueOnce(
			new ApiError({
				status: 500,
				code: "internal_error",
				message: SERVER_ERROR_MESSAGE,
			})
		)
		.mockResolvedValueOnce("Loaded data");

	renderWithClient(makeQueryClient(), <ServerDataView queryFn={queryFn} />);

	expect(await screen.findByText(SERVER_ERROR_MESSAGE)).toBeTruthy();
	await user.click(screen.getByRole("button", { name: "Retry" }));

	expect(await screen.findByText("Loaded data")).toBeTruthy();
	expect(queryFn).toHaveBeenCalledTimes(2);
});

it("does not show a toast when a query returns 404", async () => {
	const toastError = vi.spyOn(toast, "error");

	renderWithClient(makeQueryClient(), <UnknownAgentView />);

	// 断言确实是 404：401/403 同样不弹 toast，只看「出错且没有 toast」区分不出来。
	expect(await screen.findByText("Agent unavailable: 404")).toBeTruthy();
	expect(toastError).not.toHaveBeenCalled();
	expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
});

it("does not show a toast for queries that opt out with meta", async () => {
	const toastError = vi.spyOn(toast, "error");

	renderWithClient(makeQueryClient(), <SkippedToastView />);

	expect(await screen.findByText("Count unavailable")).toBeTruthy();
	expect(toastError).not.toHaveBeenCalled();
});

it("retries a failed query whose observers are all disabled", async () => {
	const user = userEvent.setup();
	const queryClient = makeQueryClient();
	const queryFn = vi
		.fn<() => Promise<string>>()
		.mockRejectedValueOnce(new Error("Server unavailable"))
		.mockResolvedValueOnce("loaded");
	// 模拟组件用 `enabled: false` + 手动 `refetch()` 的查询。
	const observer = new QueryObserver(queryClient, {
		enabled: false,
		queryKey: ["manual"],
		queryFn,
		retry: false,
	});
	const unsubscribe = observer.subscribe(() => undefined);
	render(<Toaster />);

	await observer.refetch();
	await user.click(await screen.findByRole("button", { name: "Retry" }));

	await vi.waitFor(() => {
		expect(queryClient.getQueryData(["manual"])).toBe("loaded");
	});
	expect(queryFn).toHaveBeenCalledTimes(2);
	unsubscribe();
});
