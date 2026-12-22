import { isApiError } from "@market-agent-web/api-client/api-error";

const UNAUTHORIZED_STATUS = 401;

/** 取第一条可显示的错误：schema 校验给出 issue 对象，后端字段错误是字符串。 */
export const firstErrorMessage = (
	errors: readonly unknown[]
): string | undefined => {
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

/** 提交失败且没有字段错误时 toast 的文案：401 提示重新登录，其余用后端消息或兜底文案。 */
export const submitErrorMessage = (
	error: unknown,
	{ fallback, sessionExpired }: { fallback: string; sessionExpired: string }
): string => {
	if (isApiError(error) && error.status === UNAUTHORIZED_STATUS) {
		return sessionExpired;
	}
	if (error instanceof Error && error.message !== "") {
		return error.message;
	}
	return fallback;
};

/** 按元素 ID 聚焦字段控件；Tag 区是 fieldset，聚焦其中第一个可用的选项。 */
export const focusControl = (elementId: string): void => {
	const element = document.querySelector(`[id="${elementId}"]`);
	if (element instanceof HTMLFieldSetElement) {
		element.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
		return;
	}
	if (element instanceof HTMLElement) {
		element.focus();
	}
};
