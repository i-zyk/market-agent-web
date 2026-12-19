import { QueryObserver } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { expect, it, vi } from "vitest";

import { makeQueryClient } from "@/lib/query-client";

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
