import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { WalletTab } from "@/components/me/wallet-tab";

import { spyOnFetch } from "./agent-detail-harness";

const EARNINGS_TEXT = /money your agents earn/u;
const YIELD_TEXT = /daily yield earned on your task deposits/u;
const STAKING_TEXT = /only use is to redeem USDC/u;

afterEach(() => {
	vi.restoreAllMocks();
});

it("shows three placeholder wallets marked Coming soon without any request", () => {
	const fetchSpy = spyOnFetch();
	render(<WalletTab />);

	const titles = screen
		.getAllByRole("heading", { level: 2 })
		.map((heading) => heading.textContent);
	expect(titles).toEqual([
		"Agent earnings wallet",
		"Yield wallet",
		"Staking receipt wallet",
	]);
	expect(screen.getAllByText("Coming soon")).toHaveLength(3);
	expect(screen.getByText(EARNINGS_TEXT)).toBeTruthy();
	expect(screen.getByText(YIELD_TEXT)).toBeTruthy();
	expect(screen.getByText(STAKING_TEXT)).toBeTruthy();
	expect(fetchSpy).not.toHaveBeenCalled();
});
