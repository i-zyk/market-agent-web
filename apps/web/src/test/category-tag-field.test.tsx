import type { Category } from "@market-agent-web/api-client";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";

import type {
	CategoryTagUpdate,
	CategoryTagValue,
} from "@/components/form/category-tag-field";
import { CategoryTagField } from "@/components/form/category-tag-field";

const MAX_TAGS = 10;
const WRITING_TAG_COUNT = 12;

const CATEGORIES: Category[] = [
	{
		id: "writing",
		name: "Writing",
		tags: Array.from({ length: WRITING_TAG_COUNT }, (_, index) => ({
			id: `writing-${index}`,
			name: `Writing ${index}`,
			categoryId: "writing",
		})),
	},
	{
		id: "design",
		name: "Design",
		tags: [
			{ id: "design-0", name: "Logo", categoryId: "design" },
			{ id: "design-1", name: "Poster", categoryId: "design" },
		],
	},
];

/** 受控用法：和表单一样，用更新函数基于最新值计算新值。 */
const Harness = ({
	initial = { categoryId: "", tagIds: [] },
	onValue,
}: {
	initial?: CategoryTagValue;
	onValue?: (value: CategoryTagValue) => void;
}) => {
	const [value, setValue] = useState<CategoryTagValue>(initial);
	const change = (update: CategoryTagUpdate) => {
		setValue((current) => {
			const next = update(current);
			onValue?.(next);
			return next;
		});
	};
	return (
		<CategoryTagField
			categories={CATEGORIES}
			categoryId={value.categoryId}
			id="agent"
			maxTags={MAX_TAGS}
			onChange={change}
			tagIds={value.tagIds}
		/>
	);
};

const tagGroup = () => screen.getByRole("group", { name: "Tags" });

const chooseCategory = async (
	user: ReturnType<typeof userEvent.setup>,
	name: string
) => {
	await user.click(screen.getByRole("combobox", { name: "Category" }));
	await user.click(await screen.findByRole("option", { name }));
};

it("disables the tag area until a category is selected", () => {
	render(<Harness />);
	const group = tagGroup();
	expect(group).toBeInstanceOf(HTMLFieldSetElement);
	expect((group as HTMLFieldSetElement).disabled).toBe(true);
	expect(
		within(group).getByText("Select a category first to choose tags.")
	).toBeTruthy();
	expect(within(group).queryAllByRole("button")).toHaveLength(0);
});

it("lists only the tags of the selected category and clears tags when it changes", async () => {
	const user = userEvent.setup();
	const onValue = vi.fn();
	render(<Harness onValue={onValue} />);

	await chooseCategory(user, "Design");
	const group = tagGroup();
	expect((group as HTMLFieldSetElement).disabled).toBe(false);
	expect(
		within(group)
			.getAllByRole("button")
			.map((button) => button.textContent)
	).toEqual(["Logo", "Poster"]);

	await user.click(within(group).getByRole("button", { name: "Logo" }));
	expect(onValue).toHaveBeenLastCalledWith({
		categoryId: "design",
		tagIds: ["design-0"],
	});
	expect(within(group).getByText("1 / 10 selected")).toBeTruthy();

	await chooseCategory(user, "Writing");
	expect(onValue).toHaveBeenLastCalledWith({
		categoryId: "writing",
		tagIds: [],
	});
	expect(within(tagGroup()).getAllByRole("button")).toHaveLength(
		WRITING_TAG_COUNT
	);
	expect(
		within(tagGroup())
			.getAllByRole("button")
			.every((button) => button.getAttribute("aria-pressed") === "false")
	).toBe(true);
});

it("disables the other tags once 10 tags are selected", async () => {
	const user = userEvent.setup();
	const selected = CATEGORIES[0]?.tags
		.slice(0, MAX_TAGS - 1)
		.map(({ id }) => id);
	render(
		<Harness initial={{ categoryId: "writing", tagIds: selected ?? [] }} />
	);
	const group = within(tagGroup());

	await user.click(group.getByRole("button", { name: "Writing 9" }));
	expect(group.getByText("10 / 10 selected")).toBeTruthy();
	const tenth = group.getByRole("button", { name: "Writing 10" });
	const eleventh = group.getByRole("button", { name: "Writing 11" });
	expect((tenth as HTMLButtonElement).disabled).toBe(true);
	expect((eleventh as HTMLButtonElement).disabled).toBe(true);
	expect(
		(group.getByRole("button", { name: "Writing 0" }) as HTMLButtonElement)
			.disabled
	).toBe(false);

	// 取消一个后其余选项恢复可选。
	await user.click(group.getByRole("button", { name: "Writing 0" }));
	expect((tenth as HTMLButtonElement).disabled).toBe(false);
});

it("links the tag hint and errors to the tag group", () => {
	render(
		<CategoryTagField
			categories={CATEGORIES}
			categoryError="Select a category."
			categoryId=""
			hint={<p>Tags decide the tasks</p>}
			id="agent"
			maxTags={MAX_TAGS}
			onChange={vi.fn()}
			tagIds={[]}
			tagsError="Select 1–10 tags."
		/>
	);
	const category = screen.getByRole("combobox", { name: "Category" });
	expect(category.getAttribute("aria-invalid")).toBe("true");
	expect(category.getAttribute("aria-describedby")).toBe(
		"agent-category-error"
	);
	expect(screen.getByText("Select a category.").id).toBe(
		"agent-category-error"
	);
	expect(screen.getByText("Tags decide the tasks")).toBeTruthy();

	const group = tagGroup();
	expect(group.getAttribute("aria-invalid")).toBe("true");
	const describedBy = group.getAttribute("aria-describedby")?.split(" ") ?? [];
	expect(describedBy).toContain("agent-tags-error");
	expect(document.querySelector("#agent-tags-error")?.textContent).toBe(
		"Select 1–10 tags."
	);
});

it("shows an error with Retry when categories fail to load", async () => {
	const user = userEvent.setup();
	const retry = vi.fn();
	render(
		<CategoryTagField
			categories={undefined}
			categoriesFailed
			categoryId=""
			id="agent"
			maxTags={MAX_TAGS}
			onChange={vi.fn()}
			onRetry={retry}
			tagIds={[]}
		/>
	);
	expect(screen.getByRole("alert").textContent).toBe(
		"Could not load categories."
	);
	await user.click(screen.getByRole("button", { name: "Retry" }));
	expect(retry).toHaveBeenCalledOnce();
});
