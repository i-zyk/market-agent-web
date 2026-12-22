import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EditAgentPage } from "@/components/agent/edit-agent-page";
import { AuthGuard } from "@/components/auth/auth-guard";
import { isUuid } from "@/lib/uuid";
import { messages } from "@/messages/en";

// 与详情页一致：格式非法的 ID 直接 404，页面元数据也给出 404 标题（与 not-found.tsx 一致）。
export const generateMetadata = async ({
	params,
}: PageProps<"/agents/[agentId]/edit">): Promise<Metadata> => {
	const { agentId } = await params;
	return {
		title: isUuid(agentId)
			? messages.pages.editAgent
			: messages.notFound.pageTitle,
	};
};

const EditAgentRoute = async ({
	params,
}: PageProps<"/agents/[agentId]/edit">) => {
	const { agentId } = await params;
	if (!isUuid(agentId)) {
		notFound();
	}
	return (
		<AuthGuard>
			<EditAgentPage agentId={agentId} />
		</AuthGuard>
	);
};

export default EditAgentRoute;
