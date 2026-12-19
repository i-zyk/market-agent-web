"use client";

import { Toaster } from "@market-agent-web/ui/components/sonner";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { setupApiClient } from "@/lib/api-client";
import { getQueryClient } from "@/lib/query-client";

import { MockGate } from "./mock-gate";
import { ThemeProvider } from "./theme-provider";

setupApiClient();

export default function Providers({ children }: { children: React.ReactNode }) {
	const queryClient = getQueryClient();

	return (
		<ThemeProvider
			attribute="class"
			defaultTheme="system"
			disableTransitionOnChange
			enableSystem
		>
			<QueryClientProvider client={queryClient}>
				<MockGate>{children}</MockGate>
				<ReactQueryDevtools />
			</QueryClientProvider>
			<Toaster richColors />
		</ThemeProvider>
	);
}
