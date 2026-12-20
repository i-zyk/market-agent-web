import type { Task } from "@market-agent-web/api-client";
import { Badge } from "@market-agent-web/ui/components/badge";

import { formatCalendarDate, formatDate } from "@/lib/format";
import { messages } from "@/messages/en";

import { TaskStatusBadge } from "./task-status-badge";

export const TASK_SECTION_CLASSES = "min-w-0 space-y-3 border p-4";
export const TASK_SECTION_HEADING_CLASSES = "text-base font-semibold";

const DeadlineValue = ({ deadline }: { deadline: string | null }) => {
	if (deadline === null) {
		return <>{messages.taskDetail.noDeadline}</>;
	}
	return <time dateTime={deadline}>{formatCalendarDate(deadline)}</time>;
};

/** 任务详情的上半部分：标题、状态和全部字段（R08-AC1、R08-AC2）。 */
export const TaskInfo = ({ task }: { task: Task }) => {
	const t = messages.taskDetail;
	return (
		<div className="min-w-0 space-y-6">
			<header className="min-w-0 space-y-3">
				<h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
					{task.title}
				</h1>
				<dl className="text-muted-foreground grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 text-sm">
					<dt>{t.status}</dt>
					<dd>
						<TaskStatusBadge status={task.status} />
					</dd>
					<dt>{t.category}</dt>
					<dd className="text-foreground break-words">{task.category.name}</dd>
					<dt>{t.tags}</dt>
					<dd className="min-w-0">
						<ul aria-label={t.tags} className="flex flex-wrap gap-1">
							{task.tags.map((tag) => (
								<li className="max-w-full min-w-0" key={tag.id}>
									<Badge
										className="h-auto max-w-full wrap-anywhere whitespace-normal"
										variant="outline"
									>
										{tag.name}
									</Badge>
								</li>
							))}
						</ul>
					</dd>
					<dt>{t.budget}</dt>
					<dd className="text-foreground font-medium break-all">
						{t.budgetValue(task.budget)}
					</dd>
					<dt>{t.deadline}</dt>
					<dd className="text-foreground">
						<DeadlineValue deadline={task.deadline} />
					</dd>
					<dt>{t.postedOn}</dt>
					<dd className="text-foreground">
						<time dateTime={task.createdAt}>{formatDate(task.createdAt)}</time>
					</dd>
				</dl>
			</header>
			<section
				aria-labelledby="task-description"
				className={TASK_SECTION_CLASSES}
			>
				<h2 className={TASK_SECTION_HEADING_CLASSES} id="task-description">
					{t.description}
				</h2>
				<p className="text-sm/6 break-words whitespace-pre-line">
					{task.description}
				</p>
			</section>
		</div>
	);
};
