"use client";

import { Avatar, AvatarFallback } from "@market-agent-web/ui/components/avatar";
import { Button } from "@market-agent-web/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@market-agent-web/ui/components/dropdown-menu";
import { ChevronDown, Copy, LogOut } from "lucide-react";
import { toast } from "sonner";

import { copyText } from "@/components/copy-button";
import { useAuth } from "@/lib/auth/auth-context";
import { shortenAddress } from "@/lib/format";
import { messages } from "@/messages/en";

const avatarColors = [
	"bg-gradient-to-br from-indigo-100 to-sky-200 text-indigo-900 dark:from-indigo-900 dark:to-sky-950 dark:text-sky-100",
	"bg-gradient-to-br from-emerald-100 to-teal-200 text-teal-900 dark:from-emerald-900 dark:to-teal-950 dark:text-teal-100",
	"bg-gradient-to-br from-orange-100 to-amber-200 text-amber-900 dark:from-orange-900 dark:to-amber-950 dark:text-amber-100",
] as const;

export const UserMenu = ({ onLogout }: { onLogout?: () => void }) => {
	const { logout, user } = useAuth();
	const address = user?.walletAddress;
	const label = address
		? shortenAddress(address)
		: (user?.email ?? messages.auth.account);
	const avatarText = (address?.slice(2, 4) || label.slice(0, 2)).toUpperCase();
	const colorIndex = (avatarText.codePointAt(0) ?? 0) % avatarColors.length;
	const copyAddress = async () => {
		if (!address) {
			return;
		}
		await copyText(address, {
			copiedMessage: messages.auth.addressCopied,
			failedMessage: messages.auth.addressCopyFailed,
		});
	};
	const logOut = async () => {
		try {
			await logout();
			onLogout?.();
		} catch {
			toast.error(messages.auth.logoutFailed);
		}
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={<Button className="gap-2" variant="outline" />}
			>
				<Avatar aria-hidden="true" size="sm">
					<AvatarFallback className={avatarColors[colorIndex]}>
						{avatarText}
					</AvatarFallback>
				</Avatar>
				<span className="max-w-24 truncate sm:max-w-40">{label}</span>
				<ChevronDown aria-hidden="true" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem disabled={!address} onClick={copyAddress}>
					<Copy aria-hidden="true" />
					{messages.auth.copyAddress}
				</DropdownMenuItem>
				<DropdownMenuItem onClick={logOut}>
					<LogOut aria-hidden="true" />
					{messages.auth.logOut}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
