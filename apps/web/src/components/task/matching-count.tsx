"use client";

import { useGetMatchingAgentCount } from "@market-agent-web/api-client";
import { Button } from "@market-agent-web/ui/components/button";
import { Loader2 } from "lucide-react";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { messages } from "@/messages/en";

const t = messages.taskForm.matching;

/** 分类和 Tag 停止变化这么久之后才查询匹配数量。 */
export const MATCHING_COUNT_DELAY_MS = 300;

/** 匹配数量查询失败只重试一次，尽快在组件里给出提示。 */
const MATCHING_COUNT_RETRY = 1;

/** 分类和 Tag 编成一个字符串（ID 是 UUID，不含逗号），防抖比较的是值而不是数组引用。 */
const toCriteriaKey = (
	categoryId: string,
	tagIds: readonly string[]
): string =>
	categoryId === "" || tagIds.length === 0
		? ""
		: [categoryId, ...[...tagIds].sort()].join(",");

const fromCriteriaKey = (
	key: string
): { categoryId: string; tagIds: string[] } => {
	const [categoryId = "", ...tagIds] = key === "" ? [] : key.split(",");
	return { categoryId, tagIds };
};

const MatchingMessage = ({
	count,
	failed,
	loading,
}: {
	count: number | undefined;
	failed: boolean;
	loading: boolean;
}) => {
	// 浏览器翻译可能替换文本节点，状态切换时只增删它们外层的元素。
	if (loading) {
		return (
			<span className="text-muted-foreground inline-flex items-center gap-2">
				<Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
				<span>{t.checking}</span>
			</span>
		);
	}
	if (failed) {
		return <span className="text-destructive">{t.failed}</span>;
	}
	if (count === undefined) {
		return null;
	}
	if (count === 0) {
		return (
			<span className="text-amber-700 dark:text-amber-400">
				{`${t.count(0)} ${t.noneHint}`}
			</span>
		);
	}
	return <span>{t.count(count)}</span>;
};

/**
 * 发布任务时实时显示有多少 Agent 符合所选分类和 Tag（需求 4.1 的匹配规则由后端计算）。
 * 选择停止变化 300ms 后才请求；防抖等待和请求期间显示「Checking…」；未选分类或 Tag 时不显示。
 * 查询按分类和 Tag 缓存，快速切换时只显示当前选择的结果。失败只在这里提示，不弹全局 toast，也不影响提交。
 */
export const MatchingCount = ({
	categoryId,
	onAdjustTags,
	tagIds,
}: {
	categoryId: string;
	onAdjustTags: () => void;
	tagIds: readonly string[];
}) => {
	const criteriaKey = toCriteriaKey(categoryId, tagIds);
	const debouncedKey = useDebouncedValue(criteriaKey, MATCHING_COUNT_DELAY_MS);
	const criteria = fromCriteriaKey(debouncedKey);
	const enabled = debouncedKey !== "";
	const query = useGetMatchingAgentCount(criteria, {
		query: {
			enabled,
			meta: { skipGlobalErrorToast: true },
			retry: MATCHING_COUNT_RETRY,
		},
	});

	const active = criteriaKey !== "";
	const loading = active && (criteriaKey !== debouncedKey || query.isFetching);
	const noMatches =
		active && !loading && !query.isError && query.data?.count === 0;
	const content = active ? (
		<MatchingMessage
			count={query.data?.count}
			failed={query.isError}
			loading={loading}
		/>
	) : null;

	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
			{/* 状态区始终挂载，内容变化时读屏器才能可靠地播报。 */}
			<p className="min-h-5 text-xs/relaxed" role="status">
				{content}
			</p>
			{noMatches ? (
				<Button
					onClick={onAdjustTags}
					size="sm"
					type="button"
					variant="outline"
				>
					{t.adjustTags}
				</Button>
			) : null}
		</div>
	);
};
