import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AgentDetailView } from "@/components/agent/agent-detail-view";
import { isUuid } from "@/lib/uuid";
import { messages } from "@/messages/en";

// Agent 数据在客户端获取（mock 模式下服务端拿不到数据），这里只是通用标题；
// 数据到达后 `AgentDetailView` 用 React 19 的 `<title>` 元素换成「Agent 名称 · Agent Market」。
export const metadata: Metadata = { title: messages.pages.agentDetails };

const AgentDetailsPage = async ({ params }: PageProps<"/agents/[agentId]">) => {
	const { agentId } = await params;
	// 格式非法的 ID 直接按 404 处理：不发请求，也避免 `/agents/matching-count` 这类路径
	// 被生成的客户端拼成另一个接口（返回 400 后重试并显示加载失败）。
	if (!isUuid(agentId)) {
		notFound();
	}
	return <AgentDetailView agentId={agentId} />;
};

export default AgentDetailsPage;
