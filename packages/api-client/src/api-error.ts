/** 字段级错误，对应 openapi.yaml 的 `FieldError`；`field` 为请求体字段名（camelCase）。 */
export interface ApiFieldError {
	field: string;
	message: string;
}

/** 请求失败时没有网络响应（fetch 被拒绝）时的状态码。 */
export const NETWORK_ERROR_STATUS = 0;

export const NETWORK_ERROR_CODE = "network_error";

/** 响应成功但响应体不是合法 JSON 时的错误码。 */
export const INVALID_RESPONSE_CODE = "invalid_response";

interface ApiErrorOptions {
	cause?: unknown;
	code: string;
	fieldErrors?: ApiFieldError[];
	message: string;
	status: number;
}

/**
 * 接口请求失败时由 `customFetch` 抛出。
 * 后端返回统一错误体 `{ code, message, fieldErrors? }` 时原样带出；
 * 非 JSON 错误体时 `code` 为 `http_<status>`；网络错误时 `status` 为 0、`code` 为 `network_error`。
 */
export class ApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly fieldErrors?: ApiFieldError[];

	constructor(
		{ status, code, message, fieldErrors }: ApiErrorOptions,
		errorOptions?: ErrorOptions
	) {
		super(message, errorOptions);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
		if (fieldErrors !== undefined) {
			this.fieldErrors = fieldErrors;
		}
	}
}

export const isApiError = (error: unknown): error is ApiError =>
	error instanceof ApiError;
