import { buttonVariants } from "@market-agent-web/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
} from "@market-agent-web/ui/components/empty";
import Link from "next/link";

import { messages } from "@/messages/en";

/** 统一的 404 内容：`app/not-found.tsx` 和客户端取数得到 404 的页面共用。 */
export const NotFoundState = () => (
	<Empty className="my-6 border sm:my-8">
		<EmptyHeader>
			<h1 className="text-2xl font-semibold tracking-tight">
				{messages.notFound.title}
			</h1>
			<EmptyDescription>{messages.notFound.description}</EmptyDescription>
		</EmptyHeader>
		<EmptyContent>
			<Link className={buttonVariants({ variant: "outline" })} href="/agents">
				{messages.notFound.backToMarket}
			</Link>
		</EmptyContent>
	</Empty>
);
