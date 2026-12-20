import type { Category } from "@market-agent-web/api-client";
import { z } from "zod";

import { countChars } from "@/lib/text";
import { messages } from "@/messages/en";

/** 上传 Agent（R06）和发布任务（R07）共用的校验规则。 */
const { errors } = messages.agentForm;

/** 去掉首尾空白后按码点计数的长度规则；为空时提示必填，否则提示长度范围。 */
export const textBetween = (label: string, min: number, max: number) =>
	z
		.string()
		.trim()
		.superRefine((value, ctx) => {
			const length = countChars(value);
			if (length === 0) {
				ctx.addIssue({ code: "custom", message: errors.required(label) });
				return;
			}
			if (length < min || length > max) {
				ctx.addIssue({
					code: "custom",
					message: errors.length(label, min, max),
				});
			}
		});

/** 行业分类：必选，且必须是当前分类数据里的一项。 */
export const categoryIdField = (categories: readonly Category[]) =>
	z.string().superRefine((id, ctx) => {
		if (id === "") {
			ctx.addIssue({ code: "custom", message: errors.categoryRequired });
			return;
		}
		if (!categories.some((category) => category.id === id)) {
			ctx.addIssue({ code: "custom", message: errors.categoryUnknown });
		}
	});

/** Tag 数量在 `min`～`max` 之间。 */
export const tagIdsField = (min: number, max: number) =>
	z
		.array(z.string())
		.min(min, errors.tagsRange(min, max))
		.max(max, errors.tagsRange(min, max));

/** 整表校验：Tag 必须都属于所选分类，错误挂在 `tagIds` 上。分类无效时由分类字段报错，这里跳过。 */
export const refineTagsInCategory =
	(categories: readonly Category[]) =>
	(
		{ categoryId, tagIds }: { categoryId: string; tagIds: readonly string[] },
		ctx: z.RefinementCtx
	): void => {
		const category = categories.find(({ id }) => id === categoryId);
		if (!category) {
			return;
		}
		const allowed = new Set(category.tags.map(({ id }) => id));
		if (tagIds.some((tagId) => !allowed.has(tagId))) {
			ctx.addIssue({
				code: "custom",
				message: errors.tagsOutsideCategory,
				path: ["tagIds"],
			});
		}
	};
