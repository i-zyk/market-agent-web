import { expect, it } from "vitest";

import { isUuid } from "@/lib/uuid";

it("accepts UUIDs of any version in either case", () => {
	expect(isUuid("00000000-0000-4000-8000-000000000000")).toBe(true);
	expect(isUuid("0190F3A2-7B1C-7DEF-8ABC-0123456789AB")).toBe(true);
});

it("rejects route segments that are not UUIDs", () => {
	expect(isUuid("matching-count")).toBe(false);
	expect(isUuid("")).toBe(false);
	expect(isUuid("00000000-0000-4000-8000-00000000000")).toBe(false);
	expect(isUuid("00000000-0000-4000-8000-000000000000/status")).toBe(false);
});
