import type { Category } from "@market-agent-web/api-client";
import { expect, it } from "vitest";

import type { AgentFormValues } from "@/lib/validation/agent-schema";
import { createAgentFormSchema } from "@/lib/validation/agent-schema";

const tag = (index: number, categoryId: string) => ({
	id: `${categoryId}-tag-${index}`,
	name: `Tag ${index}`,
	categoryId,
});

const CATEGORIES: Category[] = [
	{
		id: "writing",
		name: "Writing",
		tags: Array.from({ length: 12 }, (_, index) => tag(index, "writing")),
	},
	{
		id: "design",
		name: "Design",
		tags: Array.from({ length: 3 }, (_, index) => tag(index, "design")),
	},
];

const VALID: AgentFormValues = {
	name: "Copy Bot",
	categoryId: "writing",
	tagIds: ["writing-tag-0"],
	description: "Writes launch copy for Web3 products.",
	authorDescription: "Nova Labs team",
	endpoint: "https://agent.example.com/run",
	payoutAddress: "0x7e57000000000000000000000000000000000001",
	isFree: false,
};

const schema = createAgentFormSchema(CATEGORIES);

/** 返回某个字段的错误信息；没有错误时为空数组。 */
const errorsFor = (
	field: keyof AgentFormValues,
	patch: Partial<AgentFormValues>
): string[] => {
	const result = schema.safeParse({ ...VALID, ...patch });
	if (result.success) {
		return [];
	}
	return result.error.issues
		.filter((issue) => issue.path[0] === field)
		.map((issue) => issue.message);
};

const isValid = (
	field: keyof AgentFormValues,
	patch: Partial<AgentFormValues>
) => errorsFor(field, patch).length === 0;

const text = (length: number, char = "a") => char.repeat(length);
const writingTags = (count: number) =>
	Array.from({ length: count }, (_, index) => `writing-tag-${index}`);

it("accepts a valid agent and trims the text fields", () => {
	const result = schema.parse({
		...VALID,
		name: "  Copy Bot  ",
		endpoint: " https://agent.example.com/run ",
		payoutAddress: ` ${VALID.payoutAddress} `,
	});
	expect(result.name).toBe("Copy Bot");
	expect(result.endpoint).toBe("https://agent.example.com/run");
	expect(result.payoutAddress).toBe(VALID.payoutAddress);
});

it("checks the name length: 2–50 characters", () => {
	expect(errorsFor("name", { name: "" })).toEqual(["Name is required."]);
	expect(errorsFor("name", { name: text(1) })).toEqual([
		"Name must be 2–50 characters.",
	]);
	expect(isValid("name", { name: text(2) })).toBe(true);
	expect(isValid("name", { name: text(50) })).toBe(true);
	expect(isValid("name", { name: text(51) })).toBe(false);
	// 首尾空白不计入；中文按码点计数。
	expect(isValid("name", { name: `  ${text(1)}  ` })).toBe(false);
	expect(isValid("name", { name: text(50, "智") })).toBe(true);
});

it("requires a category from the list", () => {
	expect(errorsFor("categoryId", { categoryId: "", tagIds: [] })).toEqual([
		"Select a category.",
	]);
	expect(errorsFor("categoryId", { categoryId: "unknown" })).toEqual([
		"Select a category from the list.",
	]);
});

it("checks the tag count: 1–10 tags", () => {
	expect(errorsFor("tagIds", { tagIds: [] })).toEqual(["Select 1–10 tags."]);
	expect(isValid("tagIds", { tagIds: writingTags(1) })).toBe(true);
	expect(isValid("tagIds", { tagIds: writingTags(10) })).toBe(true);
	expect(errorsFor("tagIds", { tagIds: writingTags(11) })).toEqual([
		"Select 1–10 tags.",
	]);
});

it("rejects tags from another category", () => {
	expect(errorsFor("tagIds", { tagIds: ["design-tag-0"] })).toEqual([
		"Select tags from the chosen category only.",
	]);
	expect(
		errorsFor("tagIds", { tagIds: ["writing-tag-0", "design-tag-1"] })
	).toEqual(["Select tags from the chosen category only."]);
	expect(
		isValid("tagIds", { categoryId: "design", tagIds: ["design-tag-1"] })
	).toBe(true);
});

it("checks the description length: 20–2000 characters", () => {
	expect(isValid("description", { description: text(19) })).toBe(false);
	expect(isValid("description", { description: text(20) })).toBe(true);
	expect(isValid("description", { description: text(2000) })).toBe(true);
	expect(errorsFor("description", { description: text(2001) })).toEqual([
		"Agent description must be 20–2000 characters.",
	]);
});

it("checks the author description length: 10–500 characters", () => {
	expect(isValid("authorDescription", { authorDescription: text(9) })).toBe(
		false
	);
	expect(isValid("authorDescription", { authorDescription: text(10) })).toBe(
		true
	);
	expect(isValid("authorDescription", { authorDescription: text(500) })).toBe(
		true
	);
	expect(
		errorsFor("authorDescription", { authorDescription: text(501) })
	).toEqual(["Author description must be 10–500 characters."]);
});

it("accepts only https:// endpoint URLs", () => {
	expect(isValid("endpoint", { endpoint: "https://agent.example.com" })).toBe(
		true
	);
	expect(
		isValid("endpoint", { endpoint: "https://agent.example.com:8443/v1?x=1" })
	).toBe(true);
	for (const endpoint of [
		"http://agent.example.com",
		"HTTPS://agent.example.com",
		"agent.example.com",
		"https://",
		"https://exa mple.com",
		"",
	]) {
		expect(errorsFor("endpoint", { endpoint })).toEqual([
			"Enter a valid URL that starts with https://.",
		]);
	}
});

it("accepts only EVM addresses: 0x and 40 hexadecimal characters", () => {
	expect(
		isValid("payoutAddress", { payoutAddress: `0x${text(40, "a")}` })
	).toBe(true);
	expect(
		isValid("payoutAddress", {
			payoutAddress: `0x${text(20, "A")}${text(20, "9")}`,
		})
	).toBe(true);
	for (const payoutAddress of [
		`0x${text(39, "a")}`,
		`0x${text(41, "a")}`,
		`0x${text(39, "a")}g`,
		text(42, "a"),
		"",
	]) {
		expect(errorsFor("payoutAddress", { payoutAddress })).toEqual([
			"Enter a valid EVM address: 0x followed by 40 hexadecimal characters.",
		]);
	}
});
