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
import { Fragment } from "react";

import { messages } from "@/messages/en";

interface PaginationBarProps {
	getPageHref: (page: number) => Route;
	page: number;
	pageCount: number;
}

export const PaginationBar = ({
	page,
	pageCount,
	getPageHref,
}: PaginationBarProps) => {
	if (pageCount <= 1 || page > pageCount || page < 1) {
		return null;
	}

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
							render={<Link href={getPageHref(page - 1)} prefetch={false} />}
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
								render={<Link href={getPageHref(number)} prefetch={false} />}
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
							render={<Link href={getPageHref(page + 1)} prefetch={false} />}
							text={messages.pagination.next}
						/>
					</PaginationItem>
				) : null}
			</PaginationContent>
		</Pagination>
	);
};
