import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import NotFound from "@/app/not-found";

it("shows a 404 heading and a link back to the Agent Market", () => {
	render(<NotFound />);

	expect(
		screen.getByRole("heading", { level: 1, name: "Page not found" })
	).toBeTruthy();
	expect(
		screen
			.getByRole("link", { name: "Back to Agent Market" })
			.getAttribute("href")
	).toBe("/agents");
});
