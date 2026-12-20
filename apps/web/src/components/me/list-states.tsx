import { Button } from "@market-agent-web/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyHeader,
	EmptyTitle,
} from "@market-agent-web/ui/components/empty";
import { Skeleton } from "@market-agent-web/ui/components/skeleton";
import type { ReactNode } from "react";

import { messages } from "@/messages/en";

const ROW_SKELETON_KEYS = [1, 2, 3, 4];

/** 列表加载中的骨架行（R09-AC7）；读屏只播报一句加载提示。 */
export const ListSkeleton = ({ label }: { label: string }) => (
	<div>
		<p className="sr-only" role="status">
			{label}
		</p>
		<ul aria-hidden="true" className="divide-y border">
			{ROW_SKELETON_KEYS.map((key) => (
				<li className="space-y-2 p-4" key={key}>
					<Skeleton className="h-5 w-2/3 motion-reduce:animate-none" />
					<Skeleton className="h-4 w-1/3 motion-reduce:animate-none" />
				</li>
			))}
		</ul>
	</div>
);

interface ListLoadErrorProps {
	message: string;
	onRetry: () => Promise<unknown>;
	retrying: boolean;
}

/** 列表加载失败：显示错误和「Retry」（R09-AC7）。 */
export const ListLoadError = ({
	message,
	onRetry,
	retrying,
}: ListLoadErrorProps) => {
	const retry = async () => {
		await onRetry();
	};
	return (
		<Empty className="border">
			<p role="alert">{message}</p>
			<Button
				disabled={retrying}
				onClick={retry}
				type="button"
				variant="outline"
			>
				{messages.userCenter.retry}
			</Button>
		</Empty>
	);
};

interface ListEmptyProps {
	children?: ReactNode;
	message: string;
}

/** 列表为空：说明文字 + 入口按钮。 */
export const ListEmpty = ({ children, message }: ListEmptyProps) => (
	<Empty className="border">
		<EmptyHeader role="status">
			<EmptyTitle>{message}</EmptyTitle>
		</EmptyHeader>
		{children ? (
			<EmptyContent className="flex-row flex-wrap justify-center">
				{children}
			</EmptyContent>
		) : null}
	</Empty>
);
