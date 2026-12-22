import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import "../index.css";
import Header from "@/components/header";
import Providers from "@/components/providers";
import { messages } from "@/messages/en";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: {
		default: messages.app.name,
		template: `%s · ${messages.app.name}`,
	},
	description: messages.app.description,
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body
				className={`${geistSans.variable} ${geistMono.variable} antialiased`}
			>
				<Providers>
					<div className="flex min-h-svh flex-col">
						<a
							className="focus:bg-background focus:outline-ring sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2 focus:outline-2"
							href="#main-content"
						>
							{messages.nav.skipToContent}
						</a>
						<Header />
						<main
							className="mx-auto w-full max-w-7xl flex-1 px-4"
							id="main-content"
							tabIndex={-1}
						>
							{children}
						</main>
					</div>
				</Providers>
			</body>
		</html>
	);
}
