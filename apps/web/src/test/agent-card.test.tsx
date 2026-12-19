import type { AgentSummary } from "@market-agent-web/api-client";
import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { AgentCard } from "@/components/agent/agent-card";

const agent: AgentSummary = {
	id: "3928a90a-005b-4c9c-bff0-f8301dd1cfcb",
	name: "Research Assistant",
	category: { id: "research", name: "Research" },
	description: "Finds and summarizes relevant sources.",
	isFree: true,
	listedAt: "2026-12-18T12:00:00Z",
	payoutAddress: "0x1234567890abcdef1234567890abcdef1234abcd",
	tags: [
		"Search",
		"Sources",
		"Summary",
		"Citations",
		"Analysis",
		"Reports",
	].map((name) => ({ categoryId: "research", id: name.toLowerCase(), name })),
};

it("shows the summary, four tags and an overflow count with a single details link", () => {
	render(<AgentCard agent={agent} />);

	const card = within(screen.getByRole("article"));
	const link = card.getByRole("link", { name: agent.name });
	expect(link.getAttribute("href")).toBe(`/agents/${agent.id}`);
	expect(card.getAllByRole("link")).toHaveLength(1);
	expect(card.getByText(agent.category.name)).toBeTruthy();
	expect(card.getByText(agent.description)).toBeTruthy();
	expect(card.getByText("By 0x1234…abcd")).toBeTruthy();
	expect(card.getByText("Free")).toBeTruthy();

	const tags = within(card.getByRole("list", { name: "Tags" }));
	expect(tags.getAllByRole("listitem")).toHaveLength(5);
	for (const tag of agent.tags.slice(0, 4)) {
		expect(tags.getByText(tag.name)).toBeTruthy();
	}
	expect(tags.getByText("+2")).toBeTruthy();
	expect(tags.getByText("2 more tags")).toBeTruthy();
	expect(tags.queryByText("Analysis")).toBeNull();
	expect(tags.queryByText("Reports")).toBeNull();
});

it("handles a paid agent with no tags", () => {
	render(<AgentCard agent={{ ...agent, isFree: false, tags: [] }} />);

	expect(screen.getByRole("link", { name: agent.name })).toBeTruthy();
	expect(screen.queryByRole("list", { name: "Tags" })).toBeNull();
	expect(screen.queryByText("Free")).toBeNull();
});
