import { TaskStatus } from "@market-agent-web/api-client";
import { Badge } from "@market-agent-web/ui/components/badge";
import type { LucideIcon } from "lucide-react";
import {
	CircleCheck,
	CircleDashed,
	CircleDot,
	CircleSlash,
	LoaderCircle,
} from "lucide-react";

import { messages } from "@/messages/en";

interface TaskStatusMeta {
	/** 颜色只是辅助，文字和图标本身就能区分状态（R08-AC2）。 */
	className: string;
	icon: LucideIcon;
	label: string;
}

/** 任务状态的展示方式（R08 任务详情、R09「我的任务」共用）。 */
export const TASK_STATUS_META: Record<TaskStatus, TaskStatusMeta> = {
	[TaskStatus.pending_match]: {
		label: messages.taskStatus.pending_match,
		icon: CircleDashed,
		className:
			"border-amber-600/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
	},
	[TaskStatus.matched]: {
		label: messages.taskStatus.matched,
		icon: CircleDot,
		className: "border-sky-600/40 bg-sky-500/10 text-sky-800 dark:text-sky-300",
	},
	[TaskStatus.in_progress]: {
		label: messages.taskStatus.in_progress,
		icon: LoaderCircle,
		className:
			"border-violet-600/40 bg-violet-500/10 text-violet-800 dark:text-violet-300",
	},
	[TaskStatus.completed]: {
		label: messages.taskStatus.completed,
		icon: CircleCheck,
		className:
			"border-emerald-600/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
	},
	[TaskStatus.closed]: {
		label: messages.taskStatus.closed,
		icon: CircleSlash,
		className: "border-border bg-muted text-muted-foreground",
	},
};

export const TaskStatusBadge = ({ status }: { status: TaskStatus }) => {
	const { className, icon: Icon, label } = TASK_STATUS_META[status];
	return (
		<Badge className={className} variant="outline">
			<Icon aria-hidden="true" />
			{label}
		</Badge>
	);
};
