import type { Category, TaskInput } from "@market-agent-web/api-client";
import { z } from "zod";

import {
	categoryIdField,
	refineTagsInCategory,
	tagIdsField,
	textBetween,
} from "@/lib/validation/common";
import { messages } from "@/messages/en";

/**
 * 发布任务表单的校验规则（需求 3.5），与 openapi.yaml 的 `TaskInput` 约束一致。
 * 前端校验只为体验，最终以后端校验为准。
 */
export const TASK_TITLE_MIN = 5;
export const TASK_TITLE_MAX = 100;
export const TASK_TAGS_MIN = 1;
export const TASK_TAGS_MAX = 5;
export const TASK_DESCRIPTION_MIN = 20;
export const TASK_DESCRIPTION_MAX = 5000;

/**
 * 预算：大于 0 的十进制数，整数部分最多 18 位（防溢出）、最多 2 位小数，不允许多余的前导 0。
 * 只做字符串校验，不转浮点数，避免精度误差。
 */
const BUDGET_PATTERN = /^(?:0|[1-9]\d{0,17})(?:\.\d{1,2})?$/u;
const NON_ZERO_DIGIT = /[1-9]/u;
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/** 表单值：截止日期为空字符串表示不设截止日期，提交时不传（见 `toTaskInput`）。 */
export interface TaskFormValues {
	budget: string;
	categoryId: string;
	deadline: string;
	description: string;
	tagIds: string[];
	title: string;
}

/** 表单字段在页面上的顺序：提交失败后按这个顺序找第一个出错字段。 */
export const TASK_FORM_FIELDS = [
	"title",
	"categoryId",
	"tagIds",
	"description",
	"budget",
	"deadline",
] as const satisfies readonly (keyof TaskFormValues)[];

export type TaskFormField = (typeof TASK_FORM_FIELDS)[number];

export const isTaskFormField = (field: string): field is TaskFormField =>
	(TASK_FORM_FIELDS as readonly string[]).includes(field);

const { errors } = messages.taskForm;
const labels = messages.taskForm;

/** 是否是日历上真实存在的日期（排除 `2026-02-30` 这类值）。 */
const isCalendarDate = (value: string): boolean => {
	if (!CALENDAR_DATE.test(value)) {
		return false;
	}
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const budgetField = z
	.string()
	.trim()
	.superRefine((value, ctx) => {
		if (value === "") {
			ctx.addIssue({ code: "custom", message: errors.budgetRequired });
			return;
		}
		if (!BUDGET_PATTERN.test(value)) {
			ctx.addIssue({ code: "custom", message: errors.budgetFormat });
			return;
		}
		if (!NON_ZERO_DIGIT.test(value)) {
			ctx.addIssue({ code: "custom", message: errors.budgetPositive });
		}
	});

/**
 * 截止日期：可为空；不为空时必须是 `YYYY-MM-DD` 且不早于今天。
 * `getToday` 在每次校验时调用：页面跨过零点后再提交，也按新的「今天」判断。
 * 同为 `YYYY-MM-DD` 的字符串按字典序比较即按日期先后比较。
 */
const deadlineField = (getToday: () => string) =>
	z.string().superRefine((value, ctx) => {
		if (value === "") {
			return;
		}
		if (!isCalendarDate(value)) {
			ctx.addIssue({ code: "custom", message: errors.deadlineInvalid });
			return;
		}
		if (value < getToday()) {
			ctx.addIssue({ code: "custom", message: errors.deadlinePast });
		}
	});

/**
 * 按当前的分类数据生成校验 schema：分类必须存在，Tag 必须都属于所选分类。
 * `getToday` 返回用户本地的今天（`YYYY-MM-DD`），由调用方传入便于测试。
 * 输出值已去掉首尾空白。
 */
export const createTaskFormSchema = (
	categories: readonly Category[],
	getToday: () => string
) =>
	z
		.object({
			title: textBetween(labels.title, TASK_TITLE_MIN, TASK_TITLE_MAX),
			categoryId: categoryIdField(categories),
			tagIds: tagIdsField(TASK_TAGS_MIN, TASK_TAGS_MAX),
			description: textBetween(
				labels.description,
				TASK_DESCRIPTION_MIN,
				TASK_DESCRIPTION_MAX
			),
			budget: budgetField,
			deadline: deadlineField(getToday),
		})
		.superRefine(refineTagsInCategory(categories));

export type TaskFormSchema = ReturnType<typeof createTaskFormSchema>;

/** 校验通过的表单值转成请求体：没有截止日期时不传 `deadline`。 */
export const toTaskInput = ({
	deadline,
	...rest
}: TaskFormValues): TaskInput =>
	deadline === "" ? rest : { ...rest, deadline };
