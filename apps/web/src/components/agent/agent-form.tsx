"use client";

import type { AgentInput, Category } from "@market-agent-web/api-client";
import { isApiError } from "@market-agent-web/api-client/api-error";
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@market-agent-web/ui/components/alert";
import { Button } from "@market-agent-web/ui/components/button";
import { Input } from "@market-agent-web/ui/components/input";
import { Label } from "@market-agent-web/ui/components/label";
import { Switch } from "@market-agent-web/ui/components/switch";
import { Textarea } from "@market-agent-web/ui/components/textarea";
import type { AnyFieldMeta } from "@tanstack/react-form";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { Info, Loader2 } from "lucide-react";
import type { ChangeEvent, ComponentProps, FormEvent } from "react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import type { CategoryTagUpdate } from "@/components/form/category-tag-field";
import {
	CategoryTagField,
	categoryControlId,
	tagsControlId,
} from "@/components/form/category-tag-field";
import {
	describedBy,
	FieldDescription,
	FieldError,
	FormField,
} from "@/components/form/form-field";
import { applyFieldErrors, clearServerError } from "@/lib/apply-field-errors";
import { countChars } from "@/lib/text";
import type {
	AgentFormField,
	AgentFormValues,
} from "@/lib/validation/agent-schema";
import {
	AGENT_DESCRIPTION_MAX,
	AGENT_FORM_FIELDS,
	AGENT_TAGS_MAX,
	AUTHOR_DESCRIPTION_MAX,
	createAgentFormSchema,
	isAgentFormField,
} from "@/lib/validation/agent-schema";
import { messages } from "@/messages/en";

const t = messages.agentForm;
const UNAUTHORIZED_STATUS = 401;
const NO_CATEGORIES: readonly Category[] = [];

export type AgentFormMode = "create" | "edit";

export interface AgentFormProps {
	categories: readonly Category[] | undefined;
	categoriesFailed?: boolean;
	defaultValues: AgentFormValues;
	mode: AgentFormMode;
	onRetryCategories?: () => void;
	/**
	 * 提交合法的表单：成功时由调用方 toast 并跳转，返回 `true`；结果已不属于当前会话（请求期间换了账号）
	 * 时返回 `false`，表单恢复可提交；失败时抛出错误，由表单显示。
	 */
	onSubmit: (values: AgentInput) => Promise<boolean>;
	/** 收款地址的补填值（登录钱包地址）：字段为空且用户没改过时填入。 */
	payoutAddressFallback?: string | null;
	retryingCategories?: boolean;
	/** Tag 区的额外提示，如编辑时剔除了不再属于分类的 Tag。 */
	tagNotice?: string;
}

/** 取第一条可显示的错误：schema 校验给出 issue 对象，后端字段错误是字符串。 */
const firstErrorMessage = (errors: readonly unknown[]): string | undefined => {
	for (const error of errors) {
		if (typeof error === "string" && error !== "") {
			return error;
		}
		if (Array.isArray(error)) {
			const nested = firstErrorMessage(error);
			if (nested) {
				return nested;
			}
		}
		if (
			typeof error === "object" &&
			error !== null &&
			"message" in error &&
			typeof error.message === "string"
		) {
			return error.message;
		}
	}
	return undefined;
};

const submitErrorMessage = (error: unknown): string => {
	if (isApiError(error) && error.status === UNAUTHORIZED_STATUS) {
		return t.sessionExpired;
	}
	if (error instanceof Error && error.message !== "") {
		return error.message;
	}
	return t.saveFailed;
};

/** 各字段控件的元素 ID，用于提交失败后聚焦第一个出错字段。 */
const controlIds = (id: string): Record<AgentFormField, string> => ({
	name: `${id}-name`,
	categoryId: categoryControlId(id),
	tagIds: tagsControlId(id),
	description: `${id}-description`,
	authorDescription: `${id}-author-description`,
	endpoint: `${id}-endpoint`,
	payoutAddress: `${id}-payout-address`,
	isFree: `${id}-is-free`,
});

/** 聚焦元素；Tag 区是 fieldset，聚焦其中第一个可用的选项。 */
const focusControl = (elementId: string): void => {
	const element = document.querySelector(`[id="${elementId}"]`);
	if (element instanceof HTMLFieldSetElement) {
		element.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
		return;
	}
	if (element instanceof HTMLElement) {
		element.focus();
	}
};

type TextInputProps = Omit<ComponentProps<typeof Input>, "onChange"> & {
	onValueChange: (value: string) => void;
};

const TextInput = ({ onValueChange, ...props }: TextInputProps) => {
	const change = (event: ChangeEvent<HTMLInputElement>) =>
		onValueChange(event.currentTarget.value);
	return <Input {...props} onChange={change} />;
};

type TextAreaProps = Omit<ComponentProps<typeof Textarea>, "onChange"> & {
	onValueChange: (value: string) => void;
};

const TextArea = ({ onValueChange, ...props }: TextAreaProps) => {
	const change = (event: ChangeEvent<HTMLTextAreaElement>) =>
		onValueChange(event.currentTarget.value);
	return <Textarea {...props} onChange={change} />;
};

const TagHint = () => (
	<Alert role="note">
		<Info aria-hidden="true" />
		<AlertTitle>{t.tagHintTitle}</AlertTitle>
		<AlertDescription>{t.tagHint}</AlertDescription>
	</Alert>
);

/**
 * 上传 / 编辑 Agent 的表单。字段失焦后校验；提交过一次后，输入变化即重新校验。
 * 错误就地显示，提交失败时焦点移到第一个出错字段；后端字段错误显示到对应字段。
 */
export const AgentForm = ({
	categories,
	categoriesFailed = false,
	defaultValues,
	mode,
	onSubmit,
	onRetryCategories,
	payoutAddressFallback,
	retryingCategories = false,
	tagNotice,
}: AgentFormProps) => {
	const id = useId();
	const ids = controlIds(id);
	const [saved, setSaved] = useState(false);
	const schema = createAgentFormSchema(categories ?? NO_CATEGORIES);

	const focusFirstError = () => {
		const field = AGENT_FORM_FIELDS.find(
			(name) => (form.getFieldMeta(name)?.errors.length ?? 0) > 0
		);
		if (field) {
			focusControl(ids[field]);
		}
	};

	const showSubmitError = (error: unknown) => {
		const fieldErrors = isApiError(error) ? (error.fieldErrors ?? []) : [];
		if (fieldErrors.length === 0) {
			toast.error(submitErrorMessage(error));
			return;
		}
		const { applied, unmatched } = applyFieldErrors(
			form,
			fieldErrors,
			isAgentFormField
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
			onChange: ({ fieldApi }) => clearServerError(fieldApi),
		},
		onSubmit: async ({ value }) => {
			const parsed = schema.safeParse(value);
			if (!parsed.success) {
				return;
			}
			try {
				setSaved(await onSubmit(parsed.data));
			} catch (error) {
				showSubmitError(error);
			}
		},
		onSubmitInvalid: focusFirstError,
	});

	const submitted = useStore(
		form.store,
		(state) => state.submissionAttempts > 0
	);
	const isSubmitting = useStore(form.store, (state) => state.isSubmitting);

	// 登录钱包地址可能在表单挂载后才拿到（Privy 嵌入式钱包），用户没填过时补上；不覆盖用户输入。
	useEffect(() => {
		if (!payoutAddressFallback) {
			return;
		}
		const meta = form.getFieldMeta("payoutAddress");
		if (form.getFieldValue("payoutAddress") !== "" || meta?.isDirty) {
			return;
		}
		form.setFieldValue("payoutAddress", payoutAddressFallback, {
			dontUpdateMeta: true,
			dontValidate: true,
		});
	}, [form, payoutAddressFallback]);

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
		await form.validate("submit");
		await form.handleSubmit();
	};

	const busy = isSubmitting || saved;
	const submitLabel = mode === "create" ? t.submitCreate : t.submitEdit;
	const buttonLabel = isSubmitting ? t.submitting : submitLabel;

	return (
		<form className="min-w-0 space-y-6" noValidate onSubmit={submit}>
			<form.Field name="name">
				{(field) => (
					<FormField
						error={visibleError(field.state.meta)}
						id={ids.name}
						label={t.name}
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
							<CategoryTagField
								categories={categories}
								categoriesFailed={categoriesFailed}
								categoryError={visibleError(categoryField.state.meta)}
								categoryId={categoryField.state.value}
								hint={<TagHint />}
								id={id}
								maxTags={AGENT_TAGS_MAX}
								notice={tagNotice}
								onCategoryBlur={categoryField.handleBlur}
								onChange={updateCategoryTags}
								onRetry={onRetryCategories}
								onTagsBlur={tagsField.handleBlur}
								retrying={retryingCategories}
								tagIds={tagsField.state.value}
								tagsError={visibleError(tagsField.state.meta)}
							/>
						)}
					</form.Field>
				)}
			</form.Field>
			<form.Field name="description">
				{(field) => (
					<FormField
						count={{
							max: AGENT_DESCRIPTION_MAX,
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
								className="min-h-32 text-base md:text-xs"
								name={field.name}
								onBlur={field.handleBlur}
								onValueChange={field.handleChange}
								value={field.state.value}
							/>
						)}
					</FormField>
				)}
			</form.Field>
			<form.Field name="authorDescription">
				{(field) => (
					<FormField
						count={{
							max: AUTHOR_DESCRIPTION_MAX,
							value: countChars(field.state.value),
						}}
						description={t.authorDescriptionHint}
						error={visibleError(field.state.meta)}
						id={ids.authorDescription}
						label={t.authorDescription}
						required
					>
						{(control) => (
							<TextArea
								{...control}
								className="min-h-24 text-base md:text-xs"
								name={field.name}
								onBlur={field.handleBlur}
								onValueChange={field.handleChange}
								value={field.state.value}
							/>
						)}
					</FormField>
				)}
			</form.Field>
			<form.Field name="endpoint">
				{(field) => (
					<FormField
						description={t.endpointHint}
						error={visibleError(field.state.meta)}
						id={ids.endpoint}
						label={t.endpoint}
						required
					>
						{(control) => (
							<TextInput
								{...control}
								autoComplete="off"
								className="text-base md:text-xs"
								inputMode="url"
								name={field.name}
								onBlur={field.handleBlur}
								onValueChange={field.handleChange}
								placeholder="https://"
								spellCheck={false}
								type="url"
								value={field.state.value}
							/>
						)}
					</FormField>
				)}
			</form.Field>
			<form.Field name="payoutAddress">
				{(field) => (
					<FormField
						description={t.payoutAddressHint}
						error={visibleError(field.state.meta)}
						id={ids.payoutAddress}
						label={t.payoutAddress}
						required
					>
						{(control) => (
							<TextInput
								{...control}
								autoComplete="off"
								className="font-mono text-base md:text-xs"
								name={field.name}
								onBlur={field.handleBlur}
								onValueChange={field.handleChange}
								placeholder="0x"
								spellCheck={false}
								value={field.state.value}
							/>
						)}
					</FormField>
				)}
			</form.Field>
			<form.Field name="isFree">
				{(field) => {
					// 开关本身没有前端校验规则，错误只可能来自后端字段错误。
					const error = visibleError(field.state.meta);
					return (
						<div className="min-w-0 space-y-2">
							<div className="flex min-h-8 items-center gap-3">
								<Switch
									aria-describedby={describedBy({
										description: true,
										error,
										id: ids.isFree,
									})}
									aria-invalid={error ? true : undefined}
									checked={field.state.value}
									id={ids.isFree}
									nativeButton
									onCheckedChange={field.handleChange}
									render={<button onBlur={field.handleBlur} type="button" />}
								/>
								<Label className="cursor-pointer" htmlFor={ids.isFree}>
									{t.isFree}
								</Label>
							</div>
							<FieldDescription id={ids.isFree}>
								{t.isFreeHint}
							</FieldDescription>
							<FieldError error={error} id={ids.isFree} />
						</div>
					);
				}}
			</form.Field>
			<Button
				aria-busy={busy}
				className="w-full sm:w-auto"
				disabled={busy || categories === undefined}
				type="submit"
			>
				{busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
				{buttonLabel}
			</Button>
		</form>
	);
};
