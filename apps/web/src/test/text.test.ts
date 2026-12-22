import { expect, it } from "vitest";

import { countChars } from "@/lib/text";

it("ignores leading and trailing whitespace", () => {
	expect(countChars("  agent \n\t")).toBe(5);
	expect(countChars("   ")).toBe(0);
	expect(countChars("")).toBe(0);
});

it("keeps whitespace inside the text", () => {
	expect(countChars(" a b ")).toBe(3);
});

it("counts each Chinese character as one", () => {
	expect(countChars("智能体助手")).toBe(5);
	expect(countChars("AI 助手")).toBe(5);
});

it("counts each emoji code point as one", () => {
	expect(countChars("🚀")).toBe(1);
	expect(countChars("a😀b")).toBe(3);
	// "🚀".length is 2 in UTF-16; code points count it once.
	expect("🚀".length).toBe(2);
});
