import { expect, it } from "vitest";

import { shortenAddress } from "@/lib/format";

it("keeps the first six and last four characters of a wallet address", () => {
	expect(shortenAddress("0x12ab34567890abcdef1234567890abcdef1289cd")).toBe(
		"0x12ab…89cd"
	);
});

it("keeps short and empty addresses unchanged", () => {
	expect(shortenAddress("0x12ab89cd")).toBe("0x12ab89cd");
	expect(shortenAddress("0x12ab")).toBe("0x12ab");
	expect(shortenAddress("")).toBe("");
});
