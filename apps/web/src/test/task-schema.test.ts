import type { Category } from "@market-agent-web/api-client";
import { expect, it } from "vitest";

import type { TaskFormValues } from "@/lib/validation/task-schema";
import {
	createTaskFormSchema,
	toTaskInput,
} from "@/lib/validation/task-schema";

const TODAY = "2026-12-19";
const YESTERDAY = "2026-12-18";
const TOMORROW = "2026-12-20";

const tag = (index: number, categoryId: string) => ({
	id: `${categoryId}-tag-${index}`,
	name: `Tag ${index}`,
	categoryId,
});

const CATEGORIES: Category[] = [
	{
		id: "writing",
		name: "Writing",
		tags: Array.from({ length: 8 }, (_, index) => tag(index, "writing")),
	},
	{
		id: "design",
		name: "Design",
		tags: Array.from({ length: 3 }, (_, index) => tag(index, "design")),
	},
];

const VALID: TaskFormValues = {
	title: "Write launch copy",
	categoryId: "writing",
	tagIds: ["writing-tag-0"],
	description: "Write a launch thread for our new wallet.",
	budget: "100.50",
	deadline: "",
};

const schema = createTaskFormSchema(CATEGORIES, () => TODAY);

/** 返回某个字段的错误信息；没有错误时为空数组。 */
const errorsFor = (
	field: keyof TaskFormValues,
	patch: Partial<TaskFormValues>
): string[] => {
	const result = schema.safeParse({ ...VALID, ...patch });
	if (result.success) {
		return [];
	}
	return result.error.issues
		.filter((issue) => issue.path[0] === field)
		.map((issue) => issue.message);
};

const text = (length: number): string => "字".repeat(length);
const tagIds = (count: number): string[] =>
	Array.from({ length: count }, (_, index) => `writing-tag-${index}`);

it("accepts a valid task and trims the text", () => {
	const result = schema.safeParse({
		...VALID,
		title: `  ${VALID.title}  `,
		budget: " 10 ",
	});

	expect(result.success).toBe(true);
	expect(result.data?.title).toBe(VALID.title);
	expect(result.data?.budget).toBe("10");
});

it("checks the title length after trimming", () => {
	expect(errorsFor("title", { title: "" })).toEqual(["Title is required."]);
	expect(errorsFor("title", { title: text(4) })).toEqual([
		"Title must be 5–100 characters.",
	]);
	expect(errorsFor("title", { title: `  ${text(4)}  ` })).toHaveLength(1);
	expect(errorsFor("title", { title: text(5) })).toEqual([]);
	expect(errorsFor("title", { title: text(100) })).toEqual([]);
	expect(errorsFor("title", { title: text(101) })).toEqual([
		"Title must be 5–100 characters.",
	]);
});

it("requires a known category", () => {
	expect(errorsFor("categoryId", { categoryId: "", tagIds: [] })).toEqual([
		"Select a category.",
	]);
	expect(errorsFor("categoryId", { categoryId: "unknown" })).toEqual([
		"Select a category from the list.",
	]);
});

it("requires 1–5 tags from the chosen category", () => {
	expect(errorsFor("tagIds", { tagIds: tagIds(0) })).toEqual([
		"Select 1–5 tags.",
	]);
	expect(errorsFor("tagIds", { tagIds: tagIds(1) })).toEqual([]);
	expect(errorsFor("tagIds", { tagIds: tagIds(5) })).toEqual([]);
	expect(errorsFor("tagIds", { tagIds: tagIds(6) })).toEqual([
		"Select 1–5 tags.",
	]);
	expect(
		errorsFor("tagIds", { tagIds: ["writing-tag-0", "design-tag-0"] })
	).toEqual(["Select tags from the chosen category only."]);
});

it("checks the description length", () => {
	expect(errorsFor("description", { description: text(19) })).toEqual([
		"Task description must be 20–5000 characters.",
	]);
	expect(errorsFor("description", { description: text(20) })).toEqual([]);
	expect(errorsFor("description", { description: text(5000) })).toEqual([]);
	expect(errorsFor("description", { description: text(5001) })).toEqual([
		"Task description must be 20–5000 characters.",
	]);
});

it.each([
	["", "Budget is required."],
	["0", "Budget must be greater than 0."],
	["0.00", "Budget must be greater than 0."],
	[
		".5",
		"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places.",
	],
	[
		"1.234",
		"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places.",
	],
	[
		"-1",
		"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places.",
	],
	[
		"1e3",
		"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places.",
	],
	[
		"10.",
		"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places.",
	],
	[
		"007",
		"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places.",
	],
	[
		"1".repeat(19),
		"Enter an amount like 100 or 100.50: up to 18 digits and 2 decimal places.",
	],
])("rejects the budget %j", (budget, message) => {
	expect(errorsFor("budget", { budget })).toEqual([message]);
});

it.each(["0.5", "10", "10.25", "0.01", "9".repeat(18)])(
	"accepts the budget %j",
	(budget) => {
		expect(errorsFor("budget", { budget })).toEqual([]);
	}
);

it("allows no deadline or a deadline from today on", () => {
	expect(errorsFor("deadline", { deadline: "" })).toEqual([]);
	expect(errorsFor("deadline", { deadline: TODAY })).toEqual([]);
	expect(errorsFor("deadline", { deadline: TOMORROW })).toEqual([]);
	expect(errorsFor("deadline", { deadline: YESTERDAY })).toEqual([
		"The deadline cannot be earlier than today.",
	]);
	expect(errorsFor("deadline", { deadline: "2027-02-30" })).toEqual([
		"Enter a valid date.",
	]);
	expect(errorsFor("deadline", { deadline: "20/12/2026" })).toEqual([
		"Enter a valid date.",
	]);
});

it("reads today again on every validation", () => {
	let today = TODAY;
	const clockSchema = createTaskFormSchema(CATEGORIES, () => today);
	const input = { ...VALID, deadline: TODAY };

	expect(clockSchema.safeParse(input).success).toBe(true);
	today = TOMORROW;
	expect(clockSchema.safeParse(input).success).toBe(false);
});

it("leaves out an empty deadline from the request body", () => {
	expect(toTaskInput(VALID)).toEqual({
		title: VALID.title,
		categoryId: VALID.categoryId,
		tagIds: VALID.tagIds,
		description: VALID.description,
		budget: VALID.budget,
	});
	expect("deadline" in toTaskInput(VALID)).toBe(false);
	expect(toTaskInput({ ...VALID, deadline: TOMORROW }).deadline).toBe(TOMORROW);
});
