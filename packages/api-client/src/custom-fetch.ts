import type { ApiFieldError } from "./api-error";
import {
	ApiError,
	INVALID_RESPONSE_CODE,
	NETWORK_ERROR_CODE,
	NETWORK_ERROR_STATUS,
} from "./api-error";

type AccessTokenGetter = () => Promise<string | null> | string | null;

export interface ApiClientConfig {
	/** 后端地址，如 `http://localhost:8080`；为空时使用相对路径。 */
	baseUrl?: string;
	/** 返回当前用户的 access token；未登录时返回 `null`，请求不带 `Authorization`。 */
	getAccessToken?: AccessTokenGetter;
}

interface ResolvedApiClientConfig {
	baseUrl: string;
	getAccessToken: AccessTokenGetter;
}

const DEFAULT_CONFIG: ResolvedApiClientConfig = {
	baseUrl: "",
	getAccessToken: () => null,
};

const TRAILING_SLASHES = /\/+$/u;
const NO_CONTENT_STATUSES = new Set([204, 205]);

let config: ResolvedApiClientConfig = DEFAULT_CONFIG;

/**
 * 由 apps/web 调用，注入 base URL 和 token 获取函数（避免本包依赖 Privy）。
 * 按字段增量更新：省略的字段保留当前值，例如只传 `getAccessToken` 不会重置 `baseUrl`。
 */
export const configureApiClient = ({
	baseUrl,
	getAccessToken,
}: ApiClientConfig): void => {
	config = {
		baseUrl:
			baseUrl === undefined
				? config.baseUrl
				: baseUrl.replace(TRAILING_SLASHES, ""),
		getAccessToken: getAccessToken ?? config.getAccessToken,
	};
};

/** 恢复默认配置，供测试使用。 */
export const resetApiClientConfig = (): void => {
	config = DEFAULT_CONFIG;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

const isFieldError = (value: unknown): value is ApiFieldError =>
	isRecord(value) &&
	typeof value.field === "string" &&
	typeof value.message === "string";

const parseJson = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

const isAborted = (signal: RequestInit["signal"]): boolean =>
	signal?.aborted === true;

const createNetworkError = (cause: unknown): ApiError =>
	new ApiError(
		{
			status: NETWORK_ERROR_STATUS,
			code: NETWORK_ERROR_CODE,
			message: "Network error. Please check your connection and try again.",
		},
		{ cause }
	);

/** 读取 2xx 响应体：主动取消原样抛出，其他读取失败（如连接中断）包装为 `network_error`。 */
const readSuccessBody = async (
	response: Response,
	signal: RequestInit["signal"]
): Promise<string> => {
	try {
		return await response.text();
	} catch (error) {
		if (isAborted(signal)) {
			throw error;
		}
		throw createNetworkError(error);
	}
};

/** 读取错误响应体：主动取消原样抛出，其他读取失败按空响应体处理（仍按状态码报错）。 */
const readErrorBody = async (
	response: Response,
	signal: RequestInit["signal"]
): Promise<string> => {
	try {
		return await response.text();
	} catch (error) {
		if (isAborted(signal)) {
			throw error;
		}
		return "";
	}
};

const toErrorFromResponse = async (
	response: Response,
	signal: RequestInit["signal"]
): Promise<ApiError> => {
	const { status } = response;
	const body = parseJson(await readErrorBody(response, signal));
	const hasErrorBody =
		isRecord(body) &&
		typeof body.code === "string" &&
		typeof body.message === "string";

	if (!hasErrorBody) {
		return new ApiError({
			status,
			code: `http_${status}`,
			message: `Request failed with status ${status}. Please try again later.`,
		});
	}

	const fieldErrors = Array.isArray(body.fieldErrors)
		? body.fieldErrors.filter(isFieldError)
		: undefined;

	return new ApiError({
		status,
		code: String(body.code),
		message: String(body.message),
		fieldErrors,
	});
};

const buildHeaders = async (init: RequestInit): Promise<Headers> => {
	const headers = new Headers(init.headers);
	if (headers.has("Authorization")) {
		return headers;
	}

	const token = await config.getAccessToken();
	if (token) {
		headers.set("Authorization", `Bearer ${token}`);
	}
	return headers;
};

const send = async (url: string, init: RequestInit): Promise<Response> => {
	try {
		return await fetch(url, init);
	} catch (error) {
		// 主动取消（如 TanStack Query 取消查询）保持原样抛出，交给调用方识别。
		if (isAborted(init.signal)) {
			throw error;
		}
		throw createNetworkError(error);
	}
};

/**
 * orval 生成的请求函数使用的 mutator：拼接 base URL、附加 Bearer token，
 * 成功时返回解析后的响应体（204/205 或空响应体返回 `undefined`），失败时抛出 `ApiError`。
 */
export const customFetch = async <T>(
	url: string,
	init: RequestInit = {}
): Promise<T> => {
	const headers = await buildHeaders(init);
	const response = await send(`${config.baseUrl}${url}`, {
		...init,
		headers,
	});

	if (!response.ok) {
		throw await toErrorFromResponse(response, init.signal);
	}

	if (NO_CONTENT_STATUSES.has(response.status)) {
		return undefined as T;
	}

	const text = await readSuccessBody(response, init.signal);
	if (text === "") {
		return undefined as T;
	}

	const data = parseJson(text);
	if (data === undefined) {
		throw new ApiError({
			status: response.status,
			code: INVALID_RESPONSE_CODE,
			message: "The server returned an invalid response.",
		});
	}
	return data as T;
};

/** orval 用它作为生成 hooks 的错误类型（`TError`）。 */
export type ErrorType<_TErrorBody> = ApiError;

/** orval 用它作为生成的请求体类型。 */
export type BodyType<TBody> = TBody;
