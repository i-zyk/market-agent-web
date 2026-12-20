import { Badge } from "@market-agent-web/ui/components/badge";
import {
	Card,
	CardAction,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@market-agent-web/ui/components/card";

import { messages } from "@/messages/en";

/**
 * Wallet（R09-AC6）：本期只占位，说明三个钱包的用途，标注「Coming soon」。
 * 纯静态内容，不请求任何接口、不显示真实数据。
 */
export const WalletTab = () => {
	const t = messages.userCenter.wallet;
	return (
		<div className="space-y-4">
			<p className="text-muted-foreground text-sm">{t.intro}</p>
			<ul className="grid min-w-0 gap-4 md:grid-cols-3">
				{t.cards.map(({ key, title, description }) => (
					<li className="min-w-0" key={key}>
						<Card className="h-full">
							<CardHeader>
								<CardTitle>
									<h2 className="text-sm font-medium break-words">{title}</h2>
								</CardTitle>
								<CardAction>
									<Badge variant="secondary">{t.comingSoon}</Badge>
								</CardAction>
								<CardDescription>{description}</CardDescription>
							</CardHeader>
						</Card>
					</li>
				))}
			</ul>
		</div>
	);
};
