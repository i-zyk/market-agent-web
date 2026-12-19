"use client";

import { Button } from "@market-agent-web/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@market-agent-web/ui/components/dialog";

import { messages } from "@/messages/en";

interface MockLoginDialogProps {
	onCancel: () => void;
	onConfirm: () => void;
	open: boolean;
}

export const MockLoginDialog = ({
	onCancel,
	onConfirm,
	open,
}: MockLoginDialogProps) => {
	const handleOpenChange = (isOpen: boolean) => {
		if (!isOpen) {
			onCancel();
		}
	};
	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogContent showCloseButton={false}>
				<DialogHeader>
					<DialogTitle>{messages.auth.mockLogin}</DialogTitle>
					<DialogDescription>{messages.auth.mockDescription}</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button onClick={onCancel} type="button" variant="outline">
						{messages.auth.cancel}
					</Button>
					<Button onClick={onConfirm} type="button">
						{messages.auth.mockContinue}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
