"use client";

import type { Category, TaskInput } from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@market-agent-web/ui/components/alert";
import { Button } from "@market-agent-web/ui/components/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupText,
} from "@market-agent-web/ui/components/input-group";
import type { AnyFieldMeta } from "@tanstack/react-form";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { Info, Loader2 } from "lucide-react";
import type { FormEvent } from "react";
import { useId, useState } from "react";
import { toast } from "sonner";
import type { CategoryTagUpdate } from "@/components/form/category-tag-field";
import {
	CategoryTagField,
	categoryControlId,
	tagsControlId,
} from "@/components/form/category-tag-field";
import { FormField } from "@/components/form/form-field";
import {
	GroupTextInput,
	TextArea,
	TextInput,
} from "@/components/form/text-controls";
import {
	applyFieldErrors,
	clearServerError,
	isSameFieldValue,
	keepUnchangedFieldErrors,
} from "@/lib/apply-field-errors";
import { getLocalToday } from "@/lib/date";
import {
	firstErrorMessage,
	focusControl,
	submitErrorMessage,
} from "@/lib/form-errors";
import { countChars } from "@/lib/text";
import type {
	TaskFormField,
	TaskFormValues,
} from "@/lib/validation/task-schema";
import {
	createTaskFormSchema,
	isTaskFormField,
	TASK_DESCRIPTION_MAX,
	TASK_FORM_FIELDS,
	TASK_TAGS_MAX,
	toTaskInput,
} from "@/lib/validation/task-schema";
import { messages } from "@/messages/en";

import { MatchingCount } from "./matching-count";

const t = messages.taskForm;
const NO_CATEGORIES: readonly Category[] = [];

export const EMPTY_TASK_FORM: TaskFormValues = {
	title: "",
	categoryId: "",
	tagIds: [],
	description: "",
	budget: "",
	deadline: "",
};

export interface TaskFormProps {
	categories: readonly Category[] | undefined;
	categoriesFailed?: boolean;
	defaultValues?: TaskFormValues;
	onRetryCategories?: () => void;
	/**
	 * 提交合法的表单：成功时由调用方 toast 并跳转，返回 `true`；结果已不属于当前会话（请求期间换了账号）
	 * 时返回 `false`，表单恢复可提交；失败时抛出错误，由表单显示。
	 */
	onSubmit: (values: TaskInput) => Promise<boolean>;
	retryingCategories?: boolean;
}

/** 各字段控件的元素 ID，用于提交失败后聚焦第一个出错字段。 */
const controlIds = (id: string): Record<TaskFormField, string> => ({
	title: `${id}-title`,
	categoryId: categoryControlId(id),
	tagIds: tagsControlId(id),
	description: `${id}-description`,
	budget: `${id}-budget`,
	deadline: `${id}-deadline`,
});

const TagHint = () => (
	<Alert role="note">
		<Info aria-hidden="true" />
		<AlertTitle>{t.tagHintTitle}</AlertTitle>
		<AlertDescription>{t.tagHint}</AlertDescription>
	</Alert>
);

/**
 * 发布任务的表单。字段失焦后校验；提交过一次后，输入变化即重新校验。
 * 错误就地显示，提交失败时焦点移到第一个出错字段；后端字段错误显示到对应字段。
 */
export const TaskForm = ({
	categories,
	categoriesFailed = false,
	defaultValues = EMPTY_TASK_FORM,
	onRetryCategories,
	onSubmit,
	retryingCategories = false,
}: TaskFormProps) => {
	const id = useId();
	const ids = controlIds(id);
	const [saved, setSaved] = useState(false);
	const [deadlineIncomplete, setDeadlineIncomplete] = useState(false);
	// 每次校验都重新取「今天」：页面跨过零点后再提交，按新的日期判断。
	const schema = createTaskFormSchema(
		categories ?? NO_CATEGORIES,
		getLocalToday
	);

	const focusFirstError = () => {
		const field = TASK_FORM_FIELDS.find(
			(name) => (form.getFieldMeta(name)?.errors.length ?? 0) > 0
		);
		if (field) {
			focusControl(ids[field]);
		}
	};

	/**
	 * 截止日期只填了一部分时，浏览器给出的值是空字符串（`validity.badInput`）。表单用了 `noValidate`，
	 * 不读这个状态就会被当成「不填」，任务在没有截止日期的情况下发出去。
	 */
	const readDeadlineIncomplete = (): boolean => {
		const input = document.querySelector(`[id="${ids.deadline}"]`);
		return input instanceof HTMLInputElement && input.validity.badInput;
	};

	const showSubmitError = (error: unknown, submittedValues: TaskFormValues) => {
		const fieldErrors = keepUnchangedFieldErrors(
			isApiError(error) ? (error.fieldErrors ?? []) : [],
			isTaskFormField,
			(name) =>
				isSameFieldValue(form.getFieldValue(name), submittedValues[name])
		);
		if (fieldErrors.length === 0) {
			toast.error(
				submitErrorMessage(error, {
					fallback: t.saveFailed,
					sessionExpired: t.sessionExpired,
				})
			);
			return;
		}
		const { applied, unmatched } = applyFieldErrors(
			form,
			fieldErrors,
			isTaskFormField
		);
		if (unmatched.length > 0) {
			toast.error(unmatched.map(({ message }) => message).join(" "));
		}
		if (applied.length > 0) {
			focusFirstError();
		}
	};

	const form = useForm({
		defaultValues,
		validationLogic: revalidateLogic({
			mode: "blur",
			modeAfterSubmission: "change",
		}),
		validators: { onDynamic: schema },
		listeners: {
			onBlur: ({ fieldApi }) => {
				if (fieldApi.name === "deadline") {
					setDeadlineIncomplete(readDeadlineIncomplete());
				}
			},
			onChange: ({ fieldApi }) => {
				clearServerError(fieldApi);
				// 输入中途不提示，补全或清空后立即去掉错误。
				if (fieldApi.name === "deadline" && !readDeadlineIncomplete()) {
					setDeadlineIncomplete(false);
				}
			},
		},
		onSubmitMeta: { deadlineIncomplete: false },
		onSubmit: async ({ meta, value }) => {
			if (meta.deadlineIncomplete) {
				focusControl(ids.deadline);
				return;
			}
			// 请求期间表单仍可编辑，留一份提交时的值，用来判断后端错误是否还适用。
			const submittedValues = structuredClone(value);
			const parsed = schema.safeParse(value);
			if (!parsed.success) {
				return;
			}
			try {
				setSaved(await onSubmit(toTaskInput(parsed.data)));
			} catch (error) {
				showSubmitError(error, submittedValues);
			}
		},
		onSubmitInvalid: focusFirstError,
	});

	const submitted = useStore(
		form.store,
		(state) => state.submissionAttempts > 0
	);
	const isSubmitting = useStore(form.store, (state) => state.isSubmitting);

	const visibleError = (meta: AnyFieldMeta): string | undefined =>
		submitted || meta.isBlurred ? firstErrorMessage(meta.errors) : undefined;

	const updateCategoryTags = (update: CategoryTagUpdate) => {
		const current = {
			categoryId: form.getFieldValue("categoryId"),
			tagIds: form.getFieldValue("tagIds"),
		};
		const next = update(current);
		if (next === current) {
			return;
		}
		if (next.categoryId !== current.categoryId) {
			form.setFieldValue("categoryId", next.categoryId);
		}
		form.setFieldValue("tagIds", next.tagIds);
	};

	/**
	 * 提交前先用当前值重新跑一遍整表校验：失焦校验留下的错误在值改正后不会马上重算
	 * （提交前只在失焦时校验），改正后直接按 Enter 时，`handleSubmit` 会按旧错误拦下提交。
	 */
	const submit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		event.stopPropagation();
		const incomplete = readDeadlineIncomplete();
		setDeadlineIncomplete(incomplete);
		await form.validate("submit");
		await form.handleSubmit({ deadlineIncomplete: incomplete });
	};

	const busy = isSubmitting || saved;
	const focusTags = () => focusControl(ids.tagIds);

	return (
		<form className="min-w-0 space-y-6" noValidate onSubmit={submit}>
			<form.Field name="title">
				{(field) => (
					<FormField
						error={visibleError(field.state.meta)}
						id={ids.title}
						label={t.title}
						required
					>
						{(control) => (
							<TextInput
								{...control}
								autoComplete="off"
								className="text-base md:text-xs"
								name={field.name}
								onBlur={field.handleBlur}
								onValueChange={field.handleChange}
								value={field.state.value}
							/>
						)}
					</FormField>
				)}
			</form.Field>
			<form.Field name="categoryId">
				{(categoryField) => (
					<form.Field name="tagIds">
						{(tagsField) => (
							<div className="min-w-0 space-y-3">
								<CategoryTagField
									categories={categories}
									categoriesFailed={categoriesFailed}
									categoryError={visibleError(categoryField.state.meta)}
									categoryId={categoryField.state.value}
									hint={<TagHint />}
									id={id}
									maxTags={TASK_TAGS_MAX}
									onCategoryBlur={categoryField.handleBlur}
									onChange={updateCategoryTags}
									onRetry={onRetryCategories}
									onTagsBlur={tagsField.handleBlur}
									retrying={retryingCategories}
									tagIds={tagsField.state.value}
									tagsError={visibleError(tagsField.state.meta)}
								/>
								<MatchingCount
									categoryId={categoryField.state.value}
									onAdjustTags={focusTags}
									tagIds={tagsField.state.value}
								/>
							</div>
						)}
					</form.Field>
				)}
			</form.Field>
			<form.Field name="description">
				{(field) => (
					<FormField
						count={{
							max: TASK_DESCRIPTION_MAX,
							value: countChars(field.state.value),
						}}
						description={t.descriptionHint}
						error={visibleError(field.state.meta)}
						id={ids.description}
						label={t.description}
						required
					>
						{(control) => (
							<TextArea
								{...control}
								className="min-h-40 text-base md:text-xs"
								name={field.name}
								onBlur={field.handleBlur}
								onValueChange={field.handleChange}
								value={field.state.value}
							/>
						)}
					</FormField>
				)}
			</form.Field>
			<form.Field name="budget">
				{(field) => (
					<FormField
						description={t.budgetHint}
						error={visibleError(field.state.meta)}
						id={ids.budget}
						label={t.budget}
						required
					>
						{(control) => (
							<InputGroup className="sm:w-72">
								<GroupTextInput
									{...control}
									autoComplete="off"
									className="text-base md:text-xs"
									inputMode="decimal"
									name={field.name}
									onBlur={field.handleBlur}
									onValueChange={field.handleChange}
									placeholder="0.00"
									spellCheck={false}
									value={field.state.value}
								/>
								<InputGroupAddon align="inline-end">
									<InputGroupText>{t.budgetUnit}</InputGroupText>
								</InputGroupAddon>
							</InputGroup>
						)}
					</FormField>
				)}
			</form.Field>
			<form.Field name="deadline">
				{(field) => (
					<FormField
						description={t.deadlineHint}
						error={
							deadlineIncomplete
								? t.errors.deadlineInvalid
								: visibleError(field.state.meta)
						}
						id={ids.deadline}
						label={t.deadline}
					>
						{(control) => (
							<TextInput
								{...control}
								className="w-full text-base sm:w-72 md:text-xs"
								min={getLocalToday()}
								name={field.name}
								onBlur={field.handleBlur}
								onValueChange={field.handleChange}
								type="date"
								value={field.state.value}
							/>
						)}
					</FormField>
				)}
			</form.Field>
			<Button
				aria-busy={busy}
				className="w-full sm:w-auto"
				disabled={busy || categories === undefined}
				type="submit"
			>
				{busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
				{isSubmitting ? t.submitting : t.submit}
			</Button>
		</form>
	);
};
