import { buttonVariants } from "@market-agent-web/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
} from "@market-agent-web/ui/components/empty";
import type { Route } from "next";
import Link from "next/link";

import { messages } from "@/messages/en";

interface ForbiddenStateProps<T extends string> {
	/** 返回链接，如该 Agent 的公开详情页。 */
	backHref: Route<T>;
	backLabel: string;
	description: string;
	title: string;
}

/** 已登录但无权访问（403）时的说明：只给出说明和返回链接，不渲染任何受保护的内容。 */
export const ForbiddenState = <T extends string>({
	backHref,
	backLabel,
	description,
	title,
}: ForbiddenStateProps<T>) => (
	<Empty className="my-6 border sm:my-8">
		<EmptyHeader>
			<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
			<EmptyDescription>{description}</EmptyDescription>
		</EmptyHeader>
		<EmptyContent className="flex-row flex-wrap justify-center">
			<Link className={buttonVariants({ variant: "outline" })} href={backHref}>
				{backLabel}
			</Link>
			<Link className={buttonVariants({ variant: "ghost" })} href="/agents">
				{messages.notFound.backToMarket}
			</Link>
		</EmptyContent>
	</Empty>
);
