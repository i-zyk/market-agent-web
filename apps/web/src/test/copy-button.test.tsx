import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { CopyButton } from "@/components/copy-button";

const ADDRESS = "0x1234567890abcdef1234567890abcdef1234abcd";

afterEach(() => vi.restoreAllMocks());

it("copies the full text and shows a success toast", async () => {
	const user = userEvent.setup();
	const writeText = vi.spyOn(navigator.clipboard, "writeText");
	const success = vi.spyOn(toast, "success");
	render(
		<CopyButton
			copiedMessage="Address copied"
			label="Copy author address"
			text={ADDRESS}
		/>
	);

	await user.click(screen.getByRole("button", { name: "Copy author address" }));

	expect(writeText).toHaveBeenCalledWith(ADDRESS);
	expect(success).toHaveBeenCalledWith("Address copied");
});

it("shows an error toast when the clipboard rejects", async () => {
	const user = userEvent.setup();
	vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
		new Error("Clipboard denied")
	);
	const error = vi.spyOn(toast, "error");
	render(<CopyButton label="Copy author address" text={ADDRESS} />);

	await user.keyboard("{Tab}{Enter}");

	expect(error).toHaveBeenCalledWith("Could not copy");
});
