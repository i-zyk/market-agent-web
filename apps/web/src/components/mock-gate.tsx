"use client";

import { Button } from "@market-agent-web/ui/components/button";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { isApiMockEnabled, startMockServiceWorker } from "@/lib/msw";

type MockWorkerStatus = "starting" | "ready" | "failed";

const reloadPage = (): void => {
	window.location.reload();
};

/** mock 模式下等 MSW worker 启动完成再渲染发请求的子树，避免请求漏到真实后端。 */
const MockWorkerGate = ({ children }: { children: React.ReactNode }) => {
	const [status, setStatus] = useState<MockWorkerStatus>("starting");

	useEffect(() => {
		let active = true;
		const start = async (): Promise<void> => {
			try {
				await startMockServiceWorker();
				if (active) {
					setStatus("ready");
				}
			} catch {
				if (active) {
					setStatus("failed");
				}
			}
		};
		start();
		return () => {
			active = false;
		};
	}, []);

	if (status === "ready") {
		return children;
	}

	if (status === "failed") {
		// 启动失败时明确提示，不静默请求真实后端。
		return (
			<div
				className="flex h-svh flex-col items-center justify-center gap-4 px-4 text-center"
				role="alert"
			>
				<p className="text-sm">
					Failed to start the mock API. Check that mockServiceWorker.js is
					served and try again.
				</p>
				<Button onClick={reloadPage} type="button" variant="outline">
					Reload
				</Button>
			</div>
		);
	}

	return (
		<div className="flex h-svh items-center justify-center" role="status">
			<Loader2 aria-hidden="true" className="animate-spin" />
			<span className="sr-only">Starting mock API…</span>
		</div>
	);
};

/** `NEXT_PUBLIC_API_MOCK` 不为 true 时直接渲染子树，不加载 MSW。 */
export const MockGate = ({ children }: { children: React.ReactNode }) => {
	if (!isApiMockEnabled()) {
		return children;
	}
	return <MockWorkerGate>{children}</MockWorkerGate>;
};
