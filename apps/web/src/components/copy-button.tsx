"use client";

import { Button } from "@market-agent-web/ui/components/button";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import { messages } from "@/messages/en";

interface CopyMessages {
	copiedMessage?: string;
	failedMessage?: string;
}

/** 把文本写入剪贴板，并用 toast 提示结果。供复制按钮和菜单项共用。 */
export const copyText = async (
	text: string,
	{
		copiedMessage = messages.copy.copied,
		failedMessage = messages.copy.failed,
	}: CopyMessages = {}
): Promise<void> => {
	try {
		await navigator.clipboard.writeText(text);
		toast.success(copiedMessage);
	} catch {
		toast.error(failedMessage);
	}
};

interface CopyButtonProps extends CopyMessages {
	className?: string;
	/** 按钮的无障碍名称，如「Copy address」。 */
	label: string;
	text: string;
}

export const CopyButton = ({
	className,
	copiedMessage,
	failedMessage,
	label,
	text,
}: CopyButtonProps) => {
	const copy = () => copyText(text, { copiedMessage, failedMessage });
	return (
		<Button
			aria-label={label}
			className={className}
			onClick={copy}
			size="icon-sm"
			title={label}
			type="button"
			variant="outline"
		>
			<Copy aria-hidden="true" />
		</Button>
	);
};
