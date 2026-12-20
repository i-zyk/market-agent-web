import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";

import { ApiAuthBridge } from "@/components/auth/api-auth-bridge";
import { AuthGuard } from "@/components/auth/auth-guard";
import { MockAuthProvider } from "@/lib/auth/mock-auth-provider";

export type User = ReturnType<typeof userEvent.setup>;

/** 按应用里的方式组装：模拟登录 + 注入 token + AuthGuard；重试不等待。 */
export const renderWithAuth = (children: ReactNode) => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0 } },
	});
	render(
		<QueryClientProvider client={queryClient}>
			<MockAuthProvider>
				<ApiAuthBridge />
				<AuthGuard>{children}</AuthGuard>
			</MockAuthProvider>
		</QueryClientProvider>
	);
	return queryClient;
};

export const field = (name: string) => screen.getByRole("textbox", { name });

export const chooseCategory = async (user: User, name: string) => {
	await user.click(await screen.findByRole("combobox", { name: "Category" }));
	await user.click(await screen.findByRole("option", { name }));
};

export interface AgentFormInput {
	authorDescription: string;
	category: string;
	description: string;
	endpoint: string;
	name: string;
	tags: string[];
}

export const VALID_INPUT: AgentFormInput = {
	name: "Launch Helper",
	category: "Copywriting",
	tags: ["Marketing Copy", "SEO"],
	description: "Writes launch posts and landing page copy for Web3 teams.",
	authorDescription: "Built by the test team.",
	endpoint: "https://agents.example.com/launch-helper",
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
	await user.click(screen.getByRole("button", { name: first }));
	await clickTags(user, rest);
};

/** 依次填写表单（覆盖已有内容）。 */
export const fillAgentForm = async (user: User, input: AgentFormInput) => {
	await user.clear(field("Name"));
	await user.type(field("Name"), input.name);
	await chooseCategory(user, input.category);
	await clickTags(user, input.tags);
	await user.clear(field("Agent description"));
	await user.type(field("Agent description"), input.description);
	await user.clear(field("Author description"));
	await user.type(field("Author description"), input.authorDescription);
	await user.clear(field("Endpoint URL"));
	await user.type(field("Endpoint URL"), input.endpoint);
};
