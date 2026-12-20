import { TaskStatus } from "@market-agent-web/api-client";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { TaskStatusBadge } from "@/components/task/task-status-badge";

it.each([
	[TaskStatus.pending_match, "Pending match"],
	[TaskStatus.matched, "Matched"],
	[TaskStatus.in_progress, "In progress"],
	[TaskStatus.completed, "Completed"],
	[TaskStatus.closed, "Closed"],
])("labels the %s status as %s with text and an icon", (status, label) => {
	const { container } = render(<TaskStatusBadge status={status} />);

	expect(screen.getByText(label)).toBeTruthy();
	expect(container.textContent).toBe(label);
	expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
		"true"
	);
});
