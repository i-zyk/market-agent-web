import type { ApiFieldError } from "@market-agent-web/api-client/api-error";
import type {
	AnyFieldApi,
	AnyFieldLikeMetaBase,
	Updater,
} from "@tanstack/react-form";

/** TanStack Form 里用到的最小接口，便于各个表单复用。 */
interface FieldMetaTarget<TField extends string> {
	setFieldMeta: (field: TField, updater: Updater<AnyFieldLikeMetaBase>) => void;
}

export interface AppliedFieldErrors<TField extends string> {
	/** 已显示到字段上的错误对应的字段，按后端返回的顺序、去重。 */
	applied: TField[];
	/** 表单里没有对应字段的错误，由调用方用 toast 提示。 */
	unmatched: ApiFieldError[];
}

/**
 * 把后端返回的 `fieldErrors` 显示到对应的表单字段上（写进 `errorMap.onServer`）。
 *
 * 来源记为 `field`：其他字段变化触发的整表校验不会清掉它。该字段自己的值变化时，由表单的
 * `listeners.onChange` 调用 `clearServerError` 清除。
 */
export const applyFieldErrors = <TField extends string>(
	form: FieldMetaTarget<TField>,
	fieldErrors: readonly ApiFieldError[],
	isField: (field: string) => field is TField
): AppliedFieldErrors<TField> => {
	const messagesByField = new Map<TField, string[]>();
	const unmatched: ApiFieldError[] = [];
	for (const fieldError of fieldErrors) {
		const { field, message } = fieldError;
		if (!isField(field)) {
			unmatched.push(fieldError);
			continue;
		}
		messagesByField.set(field, [
			...(messagesByField.get(field) ?? []),
			message,
		]);
	}
	for (const [field, messages] of messagesByField) {
		form.setFieldMeta(field, (previous) => ({
			...previous,
			errorMap: { ...previous.errorMap, onServer: messages.join(" ") },
			errorSourceMap: { ...previous.errorSourceMap, onServer: "field" },
		}));
	}
	return { applied: [...messagesByField.keys()], unmatched };
};

/** 字段值变化后，后端针对旧值给出的错误不再适用，清除它。 */
export const clearServerError = (field: AnyFieldApi): void => {
	if (field.state.meta.errorMap.onServer === undefined) {
		return;
	}
	field.setMeta((previous) => ({
		...previous,
		errorMap: { ...previous.errorMap, onServer: undefined },
		errorSourceMap: { ...previous.errorSourceMap, onServer: undefined },
	}));
};

/**
 * 去掉提交后又被改过的字段上的后端错误。表单在请求期间仍可编辑：针对提交时旧值的错误如果写到新值上，
 * 新值的变化事件已经过去，错误不会再被清除，会一直挡住再次提交。表单里没有的字段的错误原样保留。
 */
export const keepUnchangedFieldErrors = <TField extends string>(
	fieldErrors: readonly ApiFieldError[],
	isField: (field: string) => field is TField,
	isUnchanged: (field: TField) => boolean
): ApiFieldError[] =>
	fieldErrors.filter(({ field }) => !isField(field) || isUnchanged(field));

/** 按内容比较字段值（Tag 是数组，不能按引用比较）。 */
export const isSameFieldValue = (a: unknown, b: unknown): boolean =>
	JSON.stringify(a) === JSON.stringify(b);
