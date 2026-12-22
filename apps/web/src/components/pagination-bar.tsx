import {
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
} from "@market-agent-web/ui/components/pagination";
import type { Route } from "next";
import Link from "next/link";
import type { MouseEvent, ReactElement } from "react";
import { Fragment } from "react";

import { messages } from "@/messages/en";

interface PaginationBaseProps {
	page: number;
	pageCount: number;
}

/** 链接模式：页码写在 URL 里（如 Agent 市场），每个页码是一个链接。 */
interface PaginationLinkModeProps extends PaginationBaseProps {
	getPageHref: (page: number) => Route;
	onPageChange?: never;
}

/** 按钮模式：页码保存在组件 state 里（如任务详情的匹配 Agent），每个页码是一个按钮。 */
interface PaginationButtonModeProps extends PaginationBaseProps {
	getPageHref?: never;
	onPageChange: (page: number) => void;
}

type PaginationBarProps = PaginationLinkModeProps | PaginationButtonModeProps;

export const PaginationBar = (props: PaginationBarProps) => {
	const { page, pageCount } = props;
	if (pageCount <= 1 || page > pageCount || page < 1) {
		return null;
	}

	const handlePageClick = (event: MouseEvent<HTMLButtonElement>) => {
		const target = Number(event.currentTarget.dataset.page);
		props.onPageChange?.(target);
	};

	/** 每个页码渲染成链接或按钮；按钮的目标页码放在 data 属性里，共用一个点击处理函数。 */
	const renderTarget = (target: number): ReactElement => {
		if (props.getPageHref) {
			return <Link href={props.getPageHref(target)} prefetch={false} />;
		}
		return (
			<button data-page={target} onClick={handlePageClick} type="button" />
		);
	};

	const visiblePages = Array.from(
		new Set([1, page - 1, page, page + 1, pageCount])
	)
		.filter((number) => number >= 1 && number <= pageCount)
		.sort((left, right) => left - right);

	return (
		<Pagination aria-label={messages.pagination.label}>
			<PaginationContent className="flex-wrap justify-center gap-y-1">
				{page > 1 ? (
					<PaginationItem>
						<PaginationPrevious
							aria-label={messages.pagination.previousPage}
							render={renderTarget(page - 1)}
							text={messages.pagination.previous}
						/>
					</PaginationItem>
				) : null}
				{visiblePages.map((number, index) => (
					<Fragment key={number}>
						{number - (visiblePages[index - 1] ?? 0) > 1 ? (
							<PaginationItem>
								<PaginationEllipsis />
							</PaginationItem>
						) : null}
						<PaginationItem>
							<PaginationLink
								aria-label={messages.pagination.page(number)}
								className="min-w-8"
								isActive={number === page}
								render={renderTarget(number)}
								size="default"
							>
								{number}
							</PaginationLink>
						</PaginationItem>
					</Fragment>
				))}
				{page < pageCount ? (
					<PaginationItem>
						<PaginationNext
							aria-label={messages.pagination.nextPage}
							render={renderTarget(page + 1)}
							text={messages.pagination.next}
						/>
					</PaginationItem>
				) : null}
			</PaginationContent>
		</Pagination>
	);
};
