import type { AgentInput, Category } from "@market-agent-web/api-client";
import { z } from "zod";

import {
	categoryIdField,
	refineTagsInCategory,
	tagIdsField,
	textBetween,
} from "@/lib/validation/common";
import { messages } from "@/messages/en";

/**
 * 上传 / 编辑 Agent 表单的校验规则（需求 3.4），与 openapi.yaml 的 `AgentInput` 约束一致。
 * 前端校验只为体验，最终以后端校验为准。
 */
export const AGENT_NAME_MIN = 2;
export const AGENT_NAME_MAX = 50;
export const AGENT_TAGS_MIN = 1;
export const AGENT_TAGS_MAX = 10;
export const AGENT_DESCRIPTION_MIN = 20;
export const AGENT_DESCRIPTION_MAX = 2000;
export const AUTHOR_DESCRIPTION_MIN = 10;
export const AUTHOR_DESCRIPTION_MAX = 500;

const HTTPS_PREFIX = /^https:\/\//u;
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/u;

/** 表单值：和生成的请求体类型 `AgentInput` 一致，只是在提交前没有去掉首尾空白。 */
export type AgentFormValues = AgentInput;

/** 表单字段在页面上的顺序：提交失败后按这个顺序找第一个出错字段。 */
export const AGENT_FORM_FIELDS = [
	"name",
	"categoryId",
	"tagIds",
	"description",
	"authorDescription",
	"endpoint",
	"payoutAddress",
	"isFree",
] as const satisfies readonly (keyof AgentFormValues)[];

export type AgentFormField = (typeof AGENT_FORM_FIELDS)[number];

export const isAgentFormField = (field: string): field is AgentFormField =>
	(AGENT_FORM_FIELDS as readonly string[]).includes(field);

const { errors } = messages.agentForm;

const isHttpsUrl = (value: string): boolean =>
	HTTPS_PREFIX.test(value) && URL.canParse(value);

const labels = messages.agentForm;

/**
 * 按当前的分类数据生成校验 schema：分类必须存在，Tag 必须都属于所选分类。
 * 输出值已去掉首尾空白，可以直接作为 `AgentInput` 提交。
 */
export const createAgentFormSchema = (categories: readonly Category[]) =>
	z
		.object({
			name: textBetween(labels.name, AGENT_NAME_MIN, AGENT_NAME_MAX),
			categoryId: categoryIdField(categories),
			tagIds: tagIdsField(AGENT_TAGS_MIN, AGENT_TAGS_MAX),
			description: textBetween(
				labels.description,
				AGENT_DESCRIPTION_MIN,
				AGENT_DESCRIPTION_MAX
			),
			authorDescription: textBetween(
				labels.authorDescription,
				AUTHOR_DESCRIPTION_MIN,
				AUTHOR_DESCRIPTION_MAX
			),
			endpoint: z.string().trim().refine(isHttpsUrl, errors.endpoint),
			payoutAddress: z.string().trim().regex(EVM_ADDRESS, errors.payoutAddress),
			isFree: z.boolean(),
		})
		.superRefine(refineTagsInCategory(categories));

export type AgentFormSchema = ReturnType<typeof createAgentFormSchema>;
