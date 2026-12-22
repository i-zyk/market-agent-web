/**
 * mock handler 共用的请求处理工具：识别当前用户、返回错误响应、解析查询参数与分页。
 *
 * orval 生成的 handler 只把 resolver 的返回值作为成功响应体，所以错误状态由 resolver
 * 抛出 `HttpResponse` 返回：MSW 2.x 会把 resolver 抛出的 `Response` 直接作为响应。
 */
import { HttpResponse } from "msw";
import type { Error as ErrorBody } from "../generated/model/error";
import type { FieldError } from "../generated/model/fieldError";
import { readMockTokenSubject } from "./auth";

const HTTP_STATUS = {
	badRequest: 400,
	unauthorized: 401,
	forbidden: 403,
	notFound: 404,
	conflict: 409,
} as const;

/** 抛出统一错误体 `{ code, message, fieldErrors? }` 的响应，交给 MSW 作为本次请求的响应。 */
const respondWithError = (status: number, body: ErrorBody): never => {
	// MSW 2.x 约定：resolver 抛出的 Response 直接作为响应返回（生成的 handler 只会返回成功状态）。
	throw HttpResponse.json(body, { status });
};

export const badRequest = (fieldErrors: FieldError[]): never =>
	respondWithError(HTTP_STATUS.badRequest, {
		code: "validation_failed",
		message: "Some fields are invalid. Please check and try again.",
		fieldErrors,
	});

export const unauthorized = (): never =>
	respondWithError(HTTP_STATUS.unauthorized, {
		code: "unauthorized",
		message: "Please log in to continue.",
	});

export const forbidden = (message: string): never =>
	respondWithError(HTTP_STATUS.forbidden, { code: "forbidden", message });

export const notFound = (message: string): never =>
	respondWithError(HTTP_STATUS.notFound, { code: "not_found", message });

export const conflict = (message: string): never =>
	respondWithError(HTTP_STATUS.conflict, { code: "conflict", message });

const BEARER_TOKEN = /^Bearer\s+(?<token>\S+)$/iu;

/**
 * 从 `Authorization: Bearer <mock token>` 里识别当前用户（mock 不校验签名）。
 * 没有请求头、格式不对或 token 无法解析时返回 `null`。
 */
export const readCurrentUserId = (request: Request): string | null => {
	const header = request.headers.get("Authorization")?.trim();
	if (!header) {
		return null;
	}
	const token = BEARER_TOKEN.exec(header)?.groups?.token;
	return token ? readMockTokenSubject(token) : null;
};

/** 需登录的接口：识别不出当前用户时返回 401。 */
export const requireCurrentUserId = (request: Request): string =>
	readCurrentUserId(request) ?? unauthorized();

/** 读取 JSON 请求体；不是合法 JSON 时返回 400。具体字段由调用方校验。 */
export const readJsonBody = async (request: Request): Promise<unknown> => {
	try {
		const body: unknown = await request.json();
		return body;
	} catch {
		return badRequest([
			{ field: "body", message: "Request body must be valid JSON." },
		]);
	}
};

/**
 * 文本类查询参数（`keyword`、`categoryId`、`tagIds`）的值；不存在或去掉首尾空白后为空时
 * 返回 `null`，即空值视为未筛选。
 */
export const readQueryValue = (url: URL, name: string): string | null => {
	const value = url.searchParams.get(name)?.trim();
	return value ? value : null;
};

/**
 * 有类型的查询参数（整数、布尔、枚举）的值，去掉首尾空白。只有不存在时返回 `null`；
 * 显式传了空值（如 `?page=`）时返回空字符串，由调用方当作非法值返回 400。
 */
export const readTypedQueryValue = (url: URL, name: string): string | null =>
	url.searchParams.get(name)?.trim() ?? null;

/**
 * 读取逗号分隔的 ID 列表（如 `tagIds`）。`URLSearchParams.get` 返回的值已经百分号解码，
 * 客户端把逗号编码为 `%2C` 时也能正确拆分；空项被忽略，重复项只保留一个。
 */
export const readIdListParam = (url: URL, name: string): string[] => {
	const value = readQueryValue(url, name);
	if (!value) {
		return [];
	}
	const ids = value
		.split(",")
		.map((id) => id.trim())
		.filter((id) => id !== "");
	return [...new Set(ids)];
};

/** 读取布尔查询参数：不传为 `false`，只接受 `true`、`false`（空值也是非法值）。 */
export const readBooleanParam = (
	url: URL,
	name: string,
	fieldErrors: FieldError[]
): boolean => {
	const value = readTypedQueryValue(url, name);
	if (value === null || value === "false") {
		return false;
	}
	if (value === "true") {
		return true;
	}
	fieldErrors.push({ field: name, message: "Must be true or false." });
	return false;
};

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

const POSITIVE_INTEGER = /^[1-9][0-9]*$/u;

const readPositiveIntegerParam = (
	url: URL,
	name: string,
	{ fallback, max }: { fallback: number; max: number },
	fieldErrors: FieldError[]
): number => {
	const value = readTypedQueryValue(url, name);
	if (value === null) {
		return fallback;
	}
	const parsed = POSITIVE_INTEGER.test(value) ? Number(value) : Number.NaN;
	if (!Number.isSafeInteger(parsed) || parsed > max) {
		fieldErrors.push({
			field: name,
			message: `Must be an integer between 1 and ${max}.`,
		});
		return fallback;
	}
	return parsed;
};

export interface PageRequest {
	page: number;
	pageSize: number;
}

/** 读取分页参数 `page`（默认 1）、`pageSize`（默认 20，最大 100），非法时记入 `fieldErrors`。 */
export const readPageRequest = (
	url: URL,
	fieldErrors: FieldError[]
): PageRequest => ({
	page: readPositiveIntegerParam(
		url,
		"page",
		{ fallback: DEFAULT_PAGE, max: Number.MAX_SAFE_INTEGER },
		fieldErrors
	),
	pageSize: readPositiveIntegerParam(
		url,
		"pageSize",
		{ fallback: DEFAULT_PAGE_SIZE, max: MAX_PAGE_SIZE },
		fieldErrors
	),
});

/** 有字段错误时返回 400，否则什么都不做。 */
export const assertNoFieldErrors = (fieldErrors: FieldError[]): void => {
	if (fieldErrors.length > 0) {
		badRequest(fieldErrors);
	}
};

export interface Page<Item> {
	items: Item[];
	page: number;
	pageSize: number;
	total: number;
}

/** 取出一页并转换为响应项；页码超出范围时返回空列表，`total` 仍为总条数。 */
export const paginate = <Source, Item>(
	records: readonly Source[],
	{ page, pageSize }: PageRequest,
	toItem: (record: Source) => Item
): Page<Item> => {
	const start = (page - 1) * pageSize;
	return {
		items: records.slice(start, start + pageSize).map(toItem),
		total: records.length,
		page,
		pageSize,
	};
};

const timeOf = (iso: string): number => {
	const time = Date.parse(iso);
	return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
};

/** 按时间从新到旧排序的比较函数；时间相同时按 ID 码点升序，保证分页顺序稳定。 */
export const compareNewestFirst = (
	left: { id: string; time: string },
	right: { id: string; time: string }
): number => {
	const difference = timeOf(right.time) - timeOf(left.time);
	if (difference !== 0 && !Number.isNaN(difference)) {
		return difference;
	}
	if (left.id === right.id) {
		return 0;
	}
	return left.id < right.id ? -1 : 1;
};
