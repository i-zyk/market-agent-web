import { listMyAgents, useListCategories } from "@market-agent-web/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

const CategoryNames = () => {
	const { data } = useListCategories();
	if (!data) {
		return <p>Loading categories</p>;
	}
	return (
		<ul>
			{data.map((category) => (
				<li key={category.id}>{category.name}</li>
			))}
		</ul>
	);
};

it("renders data served by the mock handlers", async () => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	render(
		<QueryClientProvider client={queryClient}>
			<CategoryNames />
		</QueryClientProvider>
	);

	expect(await screen.findByText("Copywriting")).toBeTruthy();
});

it("surfaces mock error responses as ApiError", async () => {
	await expect(listMyAgents()).rejects.toMatchObject({
		status: 401,
		code: "unauthorized",
	});
});
