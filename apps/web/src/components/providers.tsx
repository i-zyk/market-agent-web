"use client";

import { Toaster } from "@market-agent-web/ui/components/sonner";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { setupApiClient } from "@/lib/api-client";
import { AppAuthProvider } from "@/lib/auth/app-auth-provider";
import { getQueryClient } from "@/lib/query-client";

import { ApiAuthBridge } from "./auth/api-auth-bridge";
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
			<AppAuthProvider>
				<QueryClientProvider client={queryClient}>
					<ApiAuthBridge />
					<MockGate>{children}</MockGate>
					<ReactQueryDevtools />
				</QueryClientProvider>
			</AppAuthProvider>
			<Toaster richColors />
		</ThemeProvider>
	);
}
