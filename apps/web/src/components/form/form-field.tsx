import { Label } from "@market-agent-web/ui/components/label";
import { cn } from "@market-agent-web/ui/lib/utils";
import type { ReactElement, ReactNode } from "react";

import { messages } from "@/messages/en";

/** 说明、字数、错误的元素 ID 都由控件 ID 派生，方便 `aria-describedby` 关联。 */
export const fieldDescriptionId = (id: string): string => `${id}-description`;
export const fieldCountId = (id: string): string => `${id}-count`;
export const fieldErrorId = (id: string): string => `${id}-error`;

interface DescribedByOptions {
	description?: boolean;
	error?: string;
	id: string;
	withCount?: boolean;
}

/** 拼出控件的 `aria-describedby`：说明、字数、错误（只在有错误时）。没有关联内容时返回 `undefined`。 */
export const describedBy = ({
	description = false,
	error,
	id,
	withCount = false,
}: DescribedByOptions): string | undefined => {
	const ids = [
		description ? fieldDescriptionId(id) : null,
		withCount ? fieldCountId(id) : null,
		error ? fieldErrorId(id) : null,
	].filter((value) => value !== null);
	return ids.length > 0 ? ids.join(" ") : undefined;
};

/** 必填标识：视觉上显示星号，读屏由控件的 `aria-required` 告知。 */
export const RequiredMark = () => (
	<span aria-hidden="true" className="text-destructive">
		*
	</span>
);

export const FieldDescription = ({
	children,
	id,
}: {
	children: ReactNode;
	id: string;
}) => (
	<p
		className="text-muted-foreground text-xs/relaxed"
		id={fieldDescriptionId(id)}
	>
		{children}
	</p>
);

export const FieldError = ({ error, id }: { error?: string; id: string }) =>
	error ? (
		<p className="text-destructive text-xs/relaxed" id={fieldErrorId(id)}>
			{error}
		</p>
	) : null;

export const CharacterCount = ({
	count,
	id,
	max,
}: {
	count: number;
	id: string;
	max: number;
}) => (
	<p
		className={cn(
			"text-muted-foreground shrink-0 text-xs tabular-nums",
			count > max && "text-destructive"
		)}
		id={fieldCountId(id)}
	>
		{messages.agentForm.characterCount(count, max)}
	</p>
);

/** 传给输入控件的无障碍属性。 */
export interface FieldControlProps {
	"aria-describedby": string | undefined;
	"aria-invalid": true | undefined;
	"aria-required": true | undefined;
	id: string;
}

interface FormFieldProps {
	children: (control: FieldControlProps) => ReactNode;
	/** 长文本框的当前字数和上限，显示为「当前 / 上限」。 */
	count?: { max: number; value: number };
	description?: ReactElement | string;
	/** 要显示的错误；是否到了显示时机由调用方判断。 */
	error?: string;
	id: string;
	label: string;
	required?: boolean;
}

/**
 * 表单字段外壳：可见 label、必填标识、说明、字数和就地错误，
 * 并通过 `aria-invalid`、`aria-describedby` 把错误和说明关联到控件上。
 */
export const FormField = ({
	children,
	count,
	description,
	error,
	id,
	label,
	required = false,
}: FormFieldProps) => {
	const control: FieldControlProps = {
		"aria-describedby": describedBy({
			description: description !== undefined,
			error,
			id,
			withCount: count !== undefined,
		}),
		"aria-invalid": error ? true : undefined,
		"aria-required": required ? true : undefined,
		id,
	};
	return (
		<div className="min-w-0 space-y-2">
			<div className="flex items-end justify-between gap-3">
				<Label htmlFor={id}>
					{label}
					{required ? <RequiredMark /> : null}
				</Label>
				{count ? (
					<CharacterCount count={count.value} id={id} max={count.max} />
				) : null}
			</div>
			{description ? (
				<FieldDescription id={id}>{description}</FieldDescription>
			) : null}
			{children(control)}
			<FieldError error={error} id={id} />
		</div>
	);
};
