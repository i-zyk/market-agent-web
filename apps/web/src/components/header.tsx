"use client";

import { Button } from "@market-agent-web/ui/components/button";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@market-agent-web/ui/components/sheet";
import { Layers, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useRequireAuth } from "@/hooks/use-require-auth";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/messages/en";

import { LoginButton } from "./auth/login-button";
import { UserMenu } from "./auth/user-menu";
import { ModeToggle } from "./mode-toggle";

const links = [
	{ href: "/agents", label: messages.nav.market, protected: false },
	{ href: "/tasks/new", label: messages.nav.postTask, protected: true },
	{ href: "/me", label: messages.nav.account, protected: true },
] as const;

type NavLink = (typeof links)[number];
type NavDestination = NavLink["href"];

const DESKTOP_NAV_QUERY = "(min-width: 48rem)";

interface NavigationLinkProps {
	active: boolean;
	link: NavLink;
	onClose?: () => void;
	onProtectedNavigate: (path: NavDestination) => void;
}

const NavigationLink = ({
	active,
	link,
	onClose,
	onProtectedNavigate,
}: NavigationLinkProps) => {
	const navigate = (event: { preventDefault: () => void }) => {
		onClose?.();
		if (link.protected) {
			event.preventDefault();
			onProtectedNavigate(link.href);
		}
	};
	return (
		<li>
			<Link
				aria-current={active ? "page" : undefined}
				className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-ring aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground block rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-2"
				href={link.href}
				onNavigate={navigate}
				prefetch={link.protected ? false : undefined}
			>
				{link.label}
			</Link>
		</li>
	);
};

interface NavigationProps {
	className: string;
	onClose?: () => void;
	onProtectedNavigate: (path: NavDestination) => void;
	pathname: string;
}

const Navigation = ({
	className,
	onClose,
	onProtectedNavigate,
	pathname,
}: NavigationProps) => (
	<nav aria-label={messages.nav.label} className={className}>
		<ul className="flex flex-col gap-1 md:flex-row">
			{links.map((link) => (
				<NavigationLink
					active={pathname === link.href}
					key={link.href}
					link={link}
					onClose={onClose}
					onProtectedNavigate={onProtectedNavigate}
				/>
			))}
		</ul>
	</nav>
);

const Header = () => {
	const pathname = usePathname();
	const router = useRouter();
	const requireAuth = useRequireAuth();
	const { authenticated, ready } = useAuth();
	const [menuOpen, setMenuOpen] = useState(false);
	const [restoreLoginFocus, setRestoreLoginFocus] = useState(false);
	const loginButton = useRef<HTMLButtonElement>(null);
	const closeMenu = () => setMenuOpen(false);
	const focusAfterLogout = () => setRestoreLoginFocus(true);
	const navigateAfterLogin = (destination: NavDestination) => {
		requireAuth(() => router.push(destination));
	};

	useEffect(() => {
		if (restoreLoginFocus && ready && !authenticated) {
			loginButton.current?.focus();
			setRestoreLoginFocus(false);
		}
	}, [authenticated, ready, restoreLoginFocus]);

	useEffect(() => {
		if (!menuOpen) {
			return;
		}
		const desktop = window.matchMedia(DESKTOP_NAV_QUERY);
		const closeOnDesktop = () => {
			if (desktop.matches) {
				setMenuOpen(false);
			}
		};
		closeOnDesktop();
		desktop.addEventListener("change", closeOnDesktop);
		return () => desktop.removeEventListener("change", closeOnDesktop);
	}, [menuOpen]);

	return (
		<header className="bg-background border-b">
			<div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4">
				<div className="flex min-w-0 items-center gap-4 lg:gap-6">
					<Link
						aria-label={messages.nav.marketHome}
						className="focus-visible:outline-ring flex min-w-0 items-center gap-2 rounded-md text-sm font-semibold tracking-tight focus-visible:outline-2"
						href="/agents"
					>
						<span className="bg-primary text-primary-foreground grid size-8 shrink-0 place-items-center rounded-md">
							<Layers aria-hidden="true" size={18} />
						</span>
						<span className="hidden truncate min-[400px]:block">
							{messages.app.name}
						</span>
					</Link>
					<Navigation
						className="hidden shrink-0 md:block"
						onProtectedNavigate={navigateAfterLogin}
						pathname={pathname}
					/>
				</div>
				<div className="flex shrink-0 items-center gap-2">
					<ModeToggle />
					{ready && authenticated ? (
						<UserMenu onLogout={focusAfterLogout} />
					) : (
						<LoginButton ref={loginButton} />
					)}
					<div className="md:hidden">
						<Sheet onOpenChange={setMenuOpen} open={menuOpen}>
							<SheetTrigger
								render={
									<Button
										aria-label={messages.nav.openMenu}
										size="icon"
										variant="outline"
									/>
								}
							>
								<Menu aria-hidden="true" />
							</SheetTrigger>
							<SheetContent
								aria-describedby={undefined}
								className="max-w-[calc(100%-2rem)]"
								showCloseButton={false}
							>
								<SheetHeader className="flex-row items-center justify-between">
									<SheetTitle>{messages.nav.menuTitle}</SheetTitle>
									<SheetClose
										render={
											<Button
												aria-label={messages.nav.closeMenu}
												size="icon"
												variant="ghost"
											/>
										}
									>
										<X aria-hidden="true" />
									</SheetClose>
								</SheetHeader>
								<Navigation
									className="px-4"
									onClose={closeMenu}
									onProtectedNavigate={navigateAfterLogin}
									pathname={pathname}
								/>
							</SheetContent>
						</Sheet>
					</div>
				</div>
			</div>
		</header>
	);
};

export default Header;
