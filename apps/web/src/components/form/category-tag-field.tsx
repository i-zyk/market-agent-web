"use client";

import type { Category, Tag } from "@market-agent-web/api-client";
import { Button } from "@market-agent-web/ui/components/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@market-agent-web/ui/components/select";
import { Skeleton } from "@market-agent-web/ui/components/skeleton";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@market-agent-web/ui/components/toggle-group";
import type { FocusEvent, ReactNode } from "react";
import { useRef } from "react";

import { messages } from "@/messages/en";

import {
	describedBy,
	FieldDescription,
	FieldError,
	fieldCountId,
	RequiredMark,
} from "./form-field";

export interface CategoryTagValue {
	categoryId: string;
	tagIds: string[];
}

/** 以当前值为基础计算新值：父组件读表单里的最新值再调用，连续快速操作不会互相覆盖。 */
export type CategoryTagUpdate = (current: CategoryTagValue) => CategoryTagValue;

/** 分类选择框和 Tag 选择区的控件 ID：由 `id` 派生，提交失败后父组件按 ID 聚焦。 */
export const categoryControlId = (id: string): string => `${id}-category`;
export const tagsControlId = (id: string): string => `${id}-tags`;

export interface CategoryTagFieldProps {
	categories: readonly Category[] | undefined;
	/** 分类数据加载失败：显示错误和 Retry。 */
	categoriesFailed?: boolean;
	categoryError?: string;
	categoryId: string;
	/** Tag 区上方的说明（如「Tag 决定能接到哪些任务」）。 */
	hint?: ReactNode;
	id: string;
	maxTags: number;
	/** 额外提示，如编辑时原 Tag 已不属于所选分类、被剔除。 */
	notice?: string;
	onCategoryBlur?: () => void;
	onChange: (update: CategoryTagUpdate) => void;
	onRetry?: () => void;
	onTagsBlur?: () => void;
	retrying?: boolean;
	tagIds: readonly string[];
	tagsError?: string;
}

const t = messages.agentForm;

const TagOption = ({
	disabled,
	onToggle,
	tag,
}: {
	disabled: boolean;
	onToggle: (tagId: string, pressed: boolean) => void;
	tag: Tag;
}) => {
	const toggle = (pressed: boolean) => onToggle(tag.id, pressed);
	return (
		<ToggleGroupItem
			className="h-auto min-h-8 max-w-full break-all whitespace-normal"
			disabled={disabled}
			onPressedChange={toggle}
			value={tag.id}
		>
			{tag.name}
		</ToggleGroupItem>
	);
};

const CategoriesUnavailable = ({
	failed,
	onRetry,
	retrying,
}: {
	failed: boolean;
	onRetry?: () => void;
	retrying: boolean;
}) => {
	if (!failed) {
		return (
			<div className="space-y-2">
				<Skeleton aria-hidden="true" className="h-8 w-full" />
				<span className="sr-only" role="status">
					{t.categoriesLoading}
				</span>
			</div>
		);
	}
	return (
		<div className="flex flex-wrap items-center gap-3 border p-3">
			<p className="text-destructive text-xs" role="alert">
				{t.categoriesFailed}
			</p>
			{onRetry ? (
				<Button
					disabled={retrying}
					onClick={onRetry}
					size="sm"
					type="button"
					variant="outline"
				>
					{t.retry}
				</Button>
			) : null}
		</div>
	);
};

/**
 * 行业分类单选 + Tag 多选（R06 上传 Agent、R07 发布任务共用）。
 * 选了分类才列出该分类的 Tag；切换分类时清空已选 Tag；选满 `maxTags` 个后其余 Tag 不可再选。
 */
export const CategoryTagField = ({
	categories,
	categoriesFailed = false,
	categoryError,
	categoryId,
	hint,
	id,
	maxTags,
	notice,
	onCategoryBlur,
	onChange,
	onRetry,
	onTagsBlur,
	retrying = false,
	tagIds,
	tagsError,
}: CategoryTagFieldProps) => {
	const selectOpen = useRef<boolean>(false);
	const categoryLabelId = `${id}-category-label`;
	const tagsId = tagsControlId(id);
	const category = categories?.find((item) => item.id === categoryId);
	const options = (categories ?? []).map(({ id: value, name }) => ({
		label: name,
		value,
	}));
	const full = tagIds.length >= maxTags;

	const changeCategory = (value: string | null) => {
		const next = value ?? "";
		onChange((current) =>
			current.categoryId === next ? current : { categoryId: next, tagIds: [] }
		);
	};
	const toggleTag = (tagId: string, pressed: boolean) => {
		onChange((current) => {
			const selected = current.tagIds.includes(tagId);
			if (pressed && !selected && current.tagIds.length < maxTags) {
				return { ...current, tagIds: [...current.tagIds, tagId] };
			}
			if (!pressed && selected) {
				return {
					...current,
					tagIds: current.tagIds.filter((item) => item !== tagId),
				};
			}
			return current;
		});
	};
	// 弹出列表打开时焦点会移进列表，这时不算离开分类字段；关闭列表或焦点离开触发按钮才算失焦。
	const changeOpen = (open: boolean) => {
		selectOpen.current = open;
		if (!open) {
			onCategoryBlur?.();
		}
	};
	const blurCategory = () => {
		if (!selectOpen.current) {
			onCategoryBlur?.();
		}
	};
	const blurTags = (event: FocusEvent<HTMLDivElement>) => {
		const next = event.relatedTarget;
		if (next instanceof Node && event.currentTarget.contains(next)) {
			return;
		}
		onTagsBlur?.();
	};

	const categoryControl = categories ? (
		<Select
			items={options}
			onOpenChange={changeOpen}
			onValueChange={changeCategory}
			value={category ? category.id : null}
		>
			<SelectTrigger
				aria-describedby={describedBy({
					error: categoryError,
					id: categoryControlId(id),
				})}
				aria-invalid={categoryError ? true : undefined}
				aria-labelledby={categoryLabelId}
				aria-required
				className="w-full sm:w-72"
				id={categoryControlId(id)}
				onBlur={blurCategory}
			>
				<SelectValue
					className="min-w-0 overflow-hidden"
					placeholder={t.categoryPlaceholder}
				/>
			</SelectTrigger>
			<SelectContent>
				{options.map(({ label, value }) => (
					<SelectItem key={value} value={value}>
						{label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	) : (
		<CategoriesUnavailable
			failed={categoriesFailed}
			onRetry={onRetry}
			retrying={retrying}
		/>
	);

	const tags = category?.tags ?? [];
	const description = category ? notice : t.selectCategoryFirst;
	return (
		<div className="min-w-0 space-y-6">
			<div className="min-w-0 space-y-2">
				{/* 触发按钮用 aria-labelledby 取名；label 的 htmlFor 让点击 label 也能聚焦它。 */}
				<label
					className="flex items-center gap-2 text-xs leading-none"
					htmlFor={categoryControlId(id)}
					id={categoryLabelId}
				>
					{t.category}
					<RequiredMark />
				</label>
				{categoryControl}
				<FieldError error={categoryError} id={categoryControlId(id)} />
			</div>
			<fieldset
				aria-describedby={describedBy({
					description: description !== undefined,
					error: tagsError,
					id: tagsId,
					withCount: category !== undefined,
				})}
				aria-invalid={tagsError ? true : undefined}
				className="min-w-0"
				disabled={!category}
				id={tagsId}
			>
				<legend className="mb-3 flex items-center gap-2 text-xs leading-none">
					{t.tags}
					<RequiredMark />
				</legend>
				<div className="min-w-0 space-y-3">
					{hint}
					{description ? (
						<FieldDescription id={tagsId}>{description}</FieldDescription>
					) : null}
					{category ? (
						<p
							className="text-muted-foreground text-xs tabular-nums"
							id={fieldCountId(tagsId)}
						>
							{t.tagsCount(tagIds.length, maxTags)}
						</p>
					) : null}
					{tags.length > 0 ? (
						<ToggleGroup
							className="w-full flex-wrap gap-2"
							multiple
							onBlur={blurTags}
							value={[...tagIds]}
							variant="outline"
						>
							{tags.map((tag) => (
								<TagOption
									disabled={full && !tagIds.includes(tag.id)}
									key={tag.id}
									onToggle={toggleTag}
									tag={tag}
								/>
							))}
						</ToggleGroup>
					) : null}
					<FieldError error={tagsError} id={tagsId} />
				</div>
			</fieldset>
		</div>
	);
};
