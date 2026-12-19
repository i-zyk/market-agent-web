/**
 * mock handler 对请求体的校验，规则与 openapi.yaml 中 `AgentInput`、`TaskInput`、
 * `AgentStatusInput` 的约束一致（真实校验以后端为准）。校验失败时返回 400 和字段错误。
 *
 * 文本长度按去掉首尾空白后的 Unicode 码点计数，保存的是去掉首尾空白后的值。
 */
import type { AgentInput } from "../generated/model/agentInput";
import { AgentStatus } from "../generated/model/agentStatus";
import type { Category } from "../generated/model/category";
import type { FieldError } from "../generated/model/fieldError";
import type { TaskInput } from "../generated/model/taskInput";
import { assertNoFieldErrors, badRequest } from "./request";

/** 校验通过的 `AgentInput`；类型直接取自生成的请求类型，openapi.yaml 新增必填字段时编译会报错。 */
export type ValidAgentInput = Required<AgentInput>;

/** 校验通过的 `TaskInput`：省略的 `deadline` 规范化为 `null`，其余字段取自生成的请求类型。 */
export type ValidTaskInput = Required<Omit<TaskInput, "deadline">> & {
	deadline: string | null;
};

interface LengthRange {
	max: number;
	min: number;
}

const AGENT_LIMITS = {
	name: { min: 2, max: 50 },
	description: { min: 20, max: 2000 },
	authorDescription: { min: 10, max: 500 },
	tagIds: { min: 1, max: 10 },
} as const;

const TASK_LIMITS = {
	title: { min: 5, max: 100 },
	description: { min: 20, max: 5000 },
	tagIds: { min: 1, max: 5 },
} as const;

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/u;
const BUDGET = /^[0-9]{1,18}(?:\.[0-9]{1,2})?$/u;
const NON_ZERO_DIGIT = /[1-9]/u;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;
const HTTPS_PREFIX = "https://";
const ISO_DATE_LENGTH = 10;
/** 最西的时区 UTC−12：早于该时区「今天」的日期在任何时区都已经过去。 */
const WESTERNMOST_OFFSET_MS = 12 * 3_600_000;

type Body = Record<string, unknown>;

const isBody = (value: unknown): value is Body =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const countCodePoints = (value: string): number => [...value].length;

const readText = (
	body: Body,
	field: string,
	{ min, max }: LengthRange,
	fieldErrors: FieldError[]
): string => {
	const value = body[field];
	if (typeof value !== "string") {
		fieldErrors.push({ field, message: "This field is required." });
		return "";
	}
	const trimmed = value.trim();
	const length = countCodePoints(trimmed);
	if (length < min || length > max) {
		fieldErrors.push({
			field,
			message: `Must be between ${min} and ${max} characters.`,
		});
	}
	return trimmed;
};

const readCategoryId = (
	body: Body,
	categories: readonly Readonly<Category>[],
	fieldErrors: FieldError[]
): Readonly<Category> | null => {
	const { categoryId } = body;
	const category =
		typeof categoryId === "string"
			? categories.find((item) => item.id === categoryId)
			: undefined;
	if (!category) {
		fieldErrors.push({
			field: "categoryId",
			message: "Select a valid category.",
		});
		return null;
	}
	return category;
};

const readTagIds = (
	body: Body,
	category: Readonly<Category> | null,
	{ min, max }: LengthRange,
	fieldErrors: FieldError[]
): string[] => {
	const { tagIds } = body;
	if (
		!Array.isArray(tagIds) ||
		tagIds.some((tagId) => typeof tagId !== "string")
	) {
		fieldErrors.push({ field: "tagIds", message: "Select at least one tag." });
		return [];
	}
	const ids: string[] = tagIds;
	if (ids.length < min || ids.length > max) {
		fieldErrors.push({
			field: "tagIds",
			message: `Select between ${min} and ${max} tags.`,
		});
	} else if (new Set(ids).size !== ids.length) {
		fieldErrors.push({ field: "tagIds", message: "Tags must not repeat." });
	} else if (category) {
		const categoryTagIds = new Set(category.tags.map((tag) => tag.id));
		if (!ids.every((tagId) => categoryTagIds.has(tagId))) {
			fieldErrors.push({
				field: "tagIds",
				message: "Tags must belong to the selected category.",
			});
		}
	}
	return [...ids];
};

const isHttpsUrl = (value: string): boolean => {
	if (!value.startsWith(HTTPS_PREFIX)) {
		return false;
	}
	try {
		return new URL(value).protocol === "https:";
	} catch {
		return false;
	}
};

const readEndpoint = (body: Body, fieldErrors: FieldError[]): string => {
	const { endpoint } = body;
	if (typeof endpoint !== "string" || !isHttpsUrl(endpoint)) {
		fieldErrors.push({
			field: "endpoint",
			message: "Enter a valid URL starting with https://.",
		});
		return "";
	}
	return endpoint;
};

const readPayoutAddress = (body: Body, fieldErrors: FieldError[]): string => {
	const { payoutAddress } = body;
	if (typeof payoutAddress !== "string" || !EVM_ADDRESS.test(payoutAddress)) {
		fieldErrors.push({
			field: "payoutAddress",
			message: "Enter a valid EVM address (0x followed by 40 hex characters).",
		});
		return "";
	}
	return payoutAddress;
};

const readIsFree = (body: Body, fieldErrors: FieldError[]): boolean => {
	const { isFree } = body;
	if (typeof isFree !== "boolean") {
		fieldErrors.push({ field: "isFree", message: "Must be true or false." });
		return false;
	}
	return isFree;
};

const readBudget = (body: Body, fieldErrors: FieldError[]): string => {
	const { budget } = body;
	const isValid =
		typeof budget === "string" &&
		BUDGET.test(budget) &&
		NON_ZERO_DIGIT.test(budget);
	if (!isValid) {
		fieldErrors.push({
			field: "budget",
			message: "Enter an amount greater than 0 with at most 2 decimal places.",
		});
		return "";
	}
	return budget;
};

/** 是否为真实存在的日历日期（`YYYY-MM-DD`）。 */
const isCalendarDate = (value: string): boolean => {
	if (!ISO_DATE.test(value)) {
		return false;
	}
	const time = Date.parse(`${value}T00:00:00.000Z`);
	return (
		!Number.isNaN(time) &&
		new Date(time).toISOString().slice(0, ISO_DATE_LENGTH) === value
	);
};

/**
 * 截止日期可选；不能早于 UTC−12 的当前日期（openapi.yaml：后端只拒绝在任何时区都已过去的日期，
 * 前端按用户本地日期判为合法的值都能通过）。
 */
const readDeadline = (
	body: Body,
	now: Date,
	fieldErrors: FieldError[]
): string | null => {
	const { deadline } = body;
	if (deadline === undefined || deadline === null) {
		return null;
	}
	if (typeof deadline !== "string" || !isCalendarDate(deadline)) {
		fieldErrors.push({
			field: "deadline",
			message: "Enter a valid date (YYYY-MM-DD).",
		});
		return null;
	}
	const earliest = new Date(now.getTime() - WESTERNMOST_OFFSET_MS)
		.toISOString()
		.slice(0, ISO_DATE_LENGTH);
	if (deadline < earliest) {
		fieldErrors.push({
			field: "deadline",
			message: "Deadline cannot be in the past.",
		});
	}
	return deadline;
};

const requireBody = (body: unknown): Body =>
	isBody(body)
		? body
		: badRequest([
				{ field: "body", message: "Request body must be a JSON object." },
			]);

/** 校验上传或编辑 Agent 的请求体（`AgentInput`）。 */
export const validateAgentInput = (
	rawBody: unknown,
	categories: readonly Readonly<Category>[]
): ValidAgentInput => {
	const body = requireBody(rawBody);
	const fieldErrors: FieldError[] = [];
	const name = readText(body, "name", AGENT_LIMITS.name, fieldErrors);
	const category = readCategoryId(body, categories, fieldErrors);
	const tagIds = readTagIds(body, category, AGENT_LIMITS.tagIds, fieldErrors);
	const description = readText(
		body,
		"description",
		AGENT_LIMITS.description,
		fieldErrors
	);
	const authorDescription = readText(
		body,
		"authorDescription",
		AGENT_LIMITS.authorDescription,
		fieldErrors
	);
	const endpoint = readEndpoint(body, fieldErrors);
	const payoutAddress = readPayoutAddress(body, fieldErrors);
	const isFree = readIsFree(body, fieldErrors);
	assertNoFieldErrors(fieldErrors);
	return {
		name,
		categoryId: category?.id ?? "",
		tagIds,
		description,
		authorDescription,
		endpoint,
		payoutAddress,
		isFree,
	};
};

/** 校验发布任务的请求体（`TaskInput`）。 */
export const validateTaskInput = (
	rawBody: unknown,
	categories: readonly Readonly<Category>[],
	now: Date
): ValidTaskInput => {
	const body = requireBody(rawBody);
	const fieldErrors: FieldError[] = [];
	const title = readText(body, "title", TASK_LIMITS.title, fieldErrors);
	const category = readCategoryId(body, categories, fieldErrors);
	const tagIds = readTagIds(body, category, TASK_LIMITS.tagIds, fieldErrors);
	const description = readText(
		body,
		"description",
		TASK_LIMITS.description,
		fieldErrors
	);
	const budget = readBudget(body, fieldErrors);
	const deadline = readDeadline(body, now, fieldErrors);
	assertNoFieldErrors(fieldErrors);
	return {
		title,
		categoryId: category?.id ?? "",
		tagIds,
		description,
		budget,
		deadline,
	};
};

const AGENT_STATUSES: readonly string[] = Object.values(AgentStatus);

const isAgentStatus = (value: unknown): value is AgentStatus =>
	typeof value === "string" && AGENT_STATUSES.includes(value);

/** 校验上下架请求体（`AgentStatusInput`）。 */
export const validateAgentStatusInput = (rawBody: unknown): AgentStatus => {
	const { status } = requireBody(rawBody);
	return isAgentStatus(status)
		? status
		: badRequest([{ field: "status", message: "Must be listed or unlisted." }]);
};
