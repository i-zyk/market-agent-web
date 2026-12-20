interface PreviousQuery {
	queryKey: readonly unknown[];
}

/**
 * 按钮模式分页的 `placeholderData`：翻到还没缓存的页时，先保留上一页的数据（列表和分页条不卸载，
 * 键盘焦点留在刚点的页码上），新数据到达后再替换。只在同一个列表（查询键第一项是同一接口路径）
 * 内翻页时保留，换了任务就不沿用别的任务的数据。
 */
export const keepPreviousPage =
	(path: string) =>
	<TData>(
		previousData: TData | undefined,
		previousQuery: PreviousQuery | undefined
	): TData | undefined =>
		previousQuery?.queryKey[0] === path ? previousData : undefined;
