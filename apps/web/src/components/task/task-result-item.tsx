"use client";

import type {
	ResultContentType,
	TaskResult,
} from "@market-agent-web/api-client";
import { Badge } from "@market-agent-web/ui/components/badge";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@market-agent-web/ui/components/dialog";
import { cn } from "@market-agent-web/ui/lib/utils";
import { CircleCheck, ExternalLink, ImageOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { useState } from "react";

import { formatDate } from "@/lib/format";
import { messages } from "@/messages/en";

const SAFE_LINK_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);
const PREVIEW_IMAGE_SIZE = 1600;

/** 只把 http(s) 地址渲染成链接或图片；`javascript:` 等其他协议按纯文本显示。 */
export const isSafeHttpUrl = (value: string): boolean => {
	try {
		return SAFE_LINK_PROTOCOLS.has(new URL(value).protocol);
	} catch {
		return false;
	}
};

interface ResultContentProps {
	agentName: string;
	content: string;
}

const TextResult = ({ content }: ResultContentProps) => (
	<p className="text-sm/6 break-words whitespace-pre-wrap">{content}</p>
);

const ExternalResultLink = ({ href }: { href: string }) => (
	<a
		className="text-primary inline-flex max-w-full items-start gap-1 text-sm break-all underline underline-offset-4"
		href={href}
		rel="noopener noreferrer"
		target="_blank"
	>
		<span className="min-w-0">{href}</span>
		<ExternalLink aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
	</a>
);

const LinkResult = ({ agentName, content }: ResultContentProps) => {
	if (!isSafeHttpUrl(content)) {
		return <TextResult agentName={agentName} content={content} />;
	}
	return <ExternalResultLink href={content} />;
};

const ImageResult = ({ agentName, content }: ResultContentProps) => {
	const t = messages.taskDetail;
	const [failed, setFailed] = useState<boolean>(false);
	const handleError = () => {
		setFailed(true);
	};

	if (!isSafeHttpUrl(content)) {
		return <TextResult agentName={agentName} content={content} />;
	}
	if (failed) {
		return (
			<div className="space-y-2">
				<p className="text-muted-foreground bg-muted flex aspect-video w-full max-w-xs items-center justify-center gap-2 border text-sm">
					<ImageOff aria-hidden="true" className="size-4" />
					{t.imageFailed}
				</p>
				<ExternalResultLink href={content} />
			</div>
		);
	}
	const alt = t.imageAlt(agentName);
	return (
		<Dialog>
			<DialogTrigger
				aria-label={t.openImage(agentName)}
				className="bg-muted focus-visible:ring-ring/50 relative block aspect-video w-full max-w-xs overflow-hidden border outline-none focus-visible:ring-[3px]"
			>
				<Image
					alt={alt}
					className="object-cover"
					fill
					onError={handleError}
					sizes="320px"
					src={content}
					unoptimized
				/>
			</DialogTrigger>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-auto sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>{t.imagePreview}</DialogTitle>
					<DialogDescription>{alt}</DialogDescription>
				</DialogHeader>
				<Image
					alt={alt}
					className="mx-auto h-auto max-h-[70dvh] w-auto max-w-full object-contain"
					height={PREVIEW_IMAGE_SIZE}
					src={content}
					unoptimized
					width={PREVIEW_IMAGE_SIZE}
				/>
				<ExternalResultLink href={content} />
			</DialogContent>
		</Dialog>
	);
};

/** 按内容类型选择渲染方式（查表，不串联条件）。 */
const RESULT_RENDERERS: Record<
	ResultContentType,
	ComponentType<ResultContentProps>
> = {
	text: TextResult,
	link: LinkResult,
	image: ImageResult,
};

interface TaskResultItemProps {
	/** 「Select as Final」按钮；非发布者不会渲染结果区，这里也就不会有按钮。 */
	action?: ReactNode;
	isFinal: boolean;
	result: TaskResult;
}

export const TaskResultItem = ({
	action,
	isFinal,
	result,
}: TaskResultItemProps) => {
	const t = messages.taskDetail;
	const Content = RESULT_RENDERERS[result.contentType];
	return (
		<article
			aria-label={t.resultFrom(result.agent.name)}
			className={cn(
				"bg-card min-w-0 space-y-3 border p-4",
				isFinal && "border-primary ring-primary/30 ring-2"
			)}
		>
			<header className="flex min-w-0 flex-wrap items-start justify-between gap-2">
				<div className="min-w-0 space-y-1">
					<h3 className="text-sm font-semibold break-words">
						<Link
							className="underline-offset-4 hover:underline"
							href={`/agents/${result.agent.id}`}
							prefetch={false}
						>
							{result.agent.name}
						</Link>
					</h3>
					<p className="text-muted-foreground text-xs">
						{t.submittedOn}{" "}
						<time dateTime={result.submittedAt}>
							{formatDate(result.submittedAt)}
						</time>
					</p>
				</div>
				{isFinal ? (
					<Badge>
						<CircleCheck aria-hidden="true" />
						{t.final}
					</Badge>
				) : null}
			</header>
			<Content agentName={result.agent.name} content={result.content} />
			{action ? <div className="flex justify-end">{action}</div> : null}
		</article>
	);
};
