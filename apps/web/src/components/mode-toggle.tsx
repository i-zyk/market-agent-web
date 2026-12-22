"use client";

import { Button } from "@market-agent-web/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@market-agent-web/ui/components/dropdown-menu";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { messages } from "@/messages/en";

export function ModeToggle() {
	const { setTheme, theme } = useTheme();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button size="icon" variant="outline" />}>
				<Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
				<Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
				<span className="sr-only">{messages.theme.toggle}</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuRadioGroup
					onValueChange={setTheme}
					value={theme ?? "system"}
				>
					<DropdownMenuRadioItem closeOnClick value="light">
						{messages.theme.light}
					</DropdownMenuRadioItem>
					<DropdownMenuRadioItem closeOnClick value="dark">
						{messages.theme.dark}
					</DropdownMenuRadioItem>
					<DropdownMenuRadioItem closeOnClick value="system">
						{messages.theme.system}
					</DropdownMenuRadioItem>
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
