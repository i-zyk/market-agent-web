import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TaskDetailView } from "@/components/task/task-detail-view";
import { isUuid } from "@/lib/uuid";
import { messages } from "@/messages/en";

// 任务数据在客户端获取（mock 模式下服务端拿不到数据），这里只给通用标题，不取数据；
// 数据到达后 `TaskDetailView` 用 React 19 的 `<title>` 元素换成「任务标题 · Agent Market」。
// 格式非法的 ID 会走 404，页面的元数据仍然生效，所以这里也给出 404 标题，与 not-found.tsx 一致。
export const generateMetadata = async ({
	params,
}: PageProps<"/tasks/[taskId]">): Promise<Metadata> => {
	const { taskId } = await params;
	return {
		title: isUuid(taskId)
			? messages.pages.taskDetails
			: messages.notFound.pageTitle,
	};
};

const TaskDetailsPage = async ({ params }: PageProps<"/tasks/[taskId]">) => {
	const { taskId } = await params;
	// 格式非法的 ID 直接按 404 处理，不发请求。
	if (!isUuid(taskId)) {
		notFound();
	}
	return <TaskDetailView taskId={taskId} />;
};

export default TaskDetailsPage;
