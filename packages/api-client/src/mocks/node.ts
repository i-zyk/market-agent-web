/**
 * Node 测试环境使用的 MSW server（如 Vitest 的 setup 文件）。数据保存在内存里，
 * 测试之间用 `store.ts` 的 `resetStore()` 恢复种子数据。
 */
import { setupServer } from "msw/node";
import { handlers } from "./handlers";

export const server = setupServer(...handlers);
