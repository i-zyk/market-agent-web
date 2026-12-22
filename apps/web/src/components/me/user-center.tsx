"use client";

import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@market-agent-web/ui/components/tabs";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { messages } from "@/messages/en";

import { MyAgentsTab } from "./my-agents-tab";
import { MyTasksTab } from "./my-tasks-tab";
import type { UserCenterTab } from "./parse-user-center-tab";
import {
	isUserCenterTab,
	parseUserCenterTab,
	USER_CENTER_TABS,
} from "./parse-user-center-tab";
import { UsedAgentsTab } from "./used-agents-tab";
import { WalletTab } from "./wallet-tab";

const TAB_PARAM = "tab";

/**
 * 把当前标签写进 URL（`?tab=`），刷新或分享后保持（R09-AC1）。用原生 `history.replaceState`：
 * Next.js 会同步到 `useSearchParams`，不触发路由导航，也不新增历史记录。
 */
const replaceTabInUrl = (tab: UserCenterTab): void => {
	const url = new URL(window.location.href);
	url.searchParams.set(TAB_PARAM, tab);
	if (url.href !== window.location.href) {
		window.history.replaceState(null, "", url);
	}
};

/** 激活的面板可以用 Tab 聚焦（Base UI），共享组件去掉了 outline，这里补上键盘焦点样式。 */
const PANEL_CLASSES =
	"pt-2 text-sm focus-visible:ring-2 focus-visible:ring-ring/50";

/**
 * 个人中心（R09）：四个标签页。Base UI Tabs 提供 WAI-ARIA Tabs 模式（`tablist` / `tab` /
 * `tabpanel`，方向键在标签之间切换）；未激活的面板不挂载，只请求当前标签的数据。
 */
export const UserCenter = () => {
	const searchParams = useSearchParams();
	const requestedTab = searchParams.get(TAB_PARAM);
	const tab = parseUserCenterTab(requestedTab);

	// `?tab=` 是无效值时，显示 My Tasks 并把 URL 改成 `?tab=tasks`；没有 `?tab=` 时保持 `/me`。
	useEffect(() => {
		if (requestedTab !== null && requestedTab !== tab) {
			replaceTabInUrl(tab);
		}
	}, [requestedTab, tab]);

	const changeTab = (value: unknown) => {
		if (isUserCenterTab(value)) {
			replaceTabInUrl(value);
		}
	};

	return (
		<div className="space-y-6 py-6 sm:py-8">
			<header className="space-y-2">
				<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
					{messages.pages.account}
				</h1>
				<p className="text-muted-foreground text-sm">
					{messages.userCenter.description}
				</p>
			</header>
			<Tabs onValueChange={changeTab} value={tab}>
				<TabsList
					activateOnFocus
					aria-label={messages.userCenter.sections}
					className="w-full sm:w-fit"
					variant="line"
				>
					{USER_CENTER_TABS.map((value) => (
						<TabsTrigger
							className="px-2 text-xs sm:text-sm"
							key={value}
							value={value}
						>
							{messages.userCenter.tabs[value]}
						</TabsTrigger>
					))}
				</TabsList>
				<TabsContent className={PANEL_CLASSES} value="tasks">
					<MyTasksTab />
				</TabsContent>
				<TabsContent className={PANEL_CLASSES} value="agents">
					<MyAgentsTab />
				</TabsContent>
				<TabsContent className={PANEL_CLASSES} value="in-use">
					<UsedAgentsTab />
				</TabsContent>
				<TabsContent className={PANEL_CLASSES} value="wallet">
					<WalletTab />
				</TabsContent>
			</Tabs>
		</div>
	);
};
