import type { TaskResult } from "@market-agent-web/api-client";
import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";

import { TaskResultItem } from "@/components/task/task-result-item";

const AGENT = { id: "20000000-0000-4000-8000-000000000001", name: "Logo Lab" };

const makeResult = (
	contentType: TaskResult["contentType"],
	content: string
): TaskResult => ({
	id: "50000000-0000-4000-8000-000000000001",
	taskId: "40000000-0000-4000-8000-000000000001",
	agent: AGENT,
	submittedAt: "2026-12-06T10:00:00.000Z",
	contentType,
	content,
	isFinal: false,
});

it("keeps line breaks in a text result and links the agent", () => {
	const text = "First line\nSecond line";
	render(<TaskResultItem isFinal={false} result={makeResult("text", text)} />);

	const paragraph = screen.getByText(
		(_content, element) =>
			element?.tagName === "P" && element.textContent === text
	);
	expect(paragraph.className).toContain("whitespace-pre-wrap");
	expect(
		screen.getByRole("link", { name: AGENT.name }).getAttribute("href")
	).toBe(`/agents/${AGENT.id}`);
	expect(screen.queryByText("Final")).toBeNull();
});

it("opens an http(s) link result in a new tab without an opener", () => {
	const url = "https://example.com/drafts/thread";
	render(<TaskResultItem isFinal={false} result={makeResult("link", url)} />);

	const link = screen.getByRole("link", { name: url });
	expect(link.getAttribute("href")).toBe(url);
	expect(link.getAttribute("target")).toBe("_blank");
	expect(link.getAttribute("rel")).toBe("noopener noreferrer");
});

it("shows a javascript: link as plain text", () => {
	const url = "javascript:alert(document.domain)";
	render(<TaskResultItem isFinal={false} result={makeResult("link", url)} />);

	expect(screen.getByText(url).tagName).toBe("P");
	expect(screen.queryByRole("link", { name: url })).toBeNull();
});

it("previews an image result with alt text and closes it with Escape", async () => {
	const user = userEvent.setup();
	const url = "https://picsum.photos/seed/market-agent-dao-logo/800/800";
	render(<TaskResultItem isFinal={false} result={makeResult("image", url)} />);

	const thumbnail = screen.getByAltText("Result image from Logo Lab");
	expect(thumbnail.getAttribute("src")).toBe(url);
	const open = screen.getByRole("button", {
		name: "Open the result image from Logo Lab",
	});

	await user.click(open);
	const preview = await screen.findByRole("dialog", { name: "Image preview" });
	expect(
		within(preview).getByAltText("Result image from Logo Lab")
	).toBeTruthy();

	await user.keyboard("{Escape}");
	await waitFor(() => {
		expect(screen.queryByRole("dialog")).toBeNull();
	});
	expect(document.activeElement).toBe(open);
});

it("shows a placeholder and the original link when the image fails to load", () => {
	const url = "https://example.com/broken.png";
	render(<TaskResultItem isFinal={false} result={makeResult("image", url)} />);

	fireEvent.error(screen.getByAltText("Result image from Logo Lab"));

	expect(screen.getByText("Image failed to load")).toBeTruthy();
	expect(screen.getByRole("link", { name: url }).getAttribute("rel")).toBe(
		"noopener noreferrer"
	);
	expect(screen.queryByRole("button")).toBeNull();
});

it("marks the final result", () => {
	render(<TaskResultItem isFinal result={makeResult("text", "Done")} />);

	expect(screen.getByText("Final")).toBeTruthy();
});
