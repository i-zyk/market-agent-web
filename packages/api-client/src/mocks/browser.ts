/**
 * mock 模式在浏览器里使用的 MSW worker。只能通过动态 `import()` 在 `NEXT_PUBLIC_API_MOCK=true`
 * 时加载，避免 msw 进入真实模式的 bundle；需要 `public/mockServiceWorker.js`（`msw init` 生成）。
 */
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

export const worker = setupWorker(...handlers);
