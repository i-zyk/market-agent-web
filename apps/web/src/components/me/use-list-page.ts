"use client";

import { useEffect } from "react";

interface PagedResult {
	items: readonly unknown[];
	pageSize: number;
	total: number;
}

/** 总页数；没有数据时也算 1 页。 */
export const getPageCount = ({ total, pageSize }: PagedResult): number =>
	Math.max(1, Math.ceil(total / pageSize));

interface PageClampOptions {
	data: PagedResult | undefined;
	isPlaceholderData: boolean;
	page: number;
	setPage: (page: number) => void;
}

/**
 * 「我的」列表的页码只保存在组件 state 里（不进 URL）。移除等操作导致当前页变空、
 * 又不是第 1 页时，自动回到最后一个有数据的页。`data` 是占位数据（翻页时保留的上一页）时
 * 不处理，等真实结果到达。返回 `true` 表示正在回退，调用方应继续显示加载状态而不是空状态。
 */
export const usePageClamp = ({
	data,
	isPlaceholderData,
	page,
	setPage,
}: PageClampOptions): boolean => {
	const lastPage = data && !isPlaceholderData ? getPageCount(data) : null;
	const isPastLastPage =
		lastPage !== null && data?.items.length === 0 && page > lastPage;

	useEffect(() => {
		if (isPastLastPage && lastPage !== null) {
			setPage(lastPage);
		}
	}, [isPastLastPage, lastPage, setPage]);

	return isPastLastPage;
};
