/**
 * 端到端测试构建时注入的 `NEXT_PUBLIC_API_URL`。`.test` 是保留域名，不会被解析，
 * 请求能拿到响应就说明是浏览器里的 MSW Service Worker 回答的，没有走网络。
 */
export const E2E_API_URL = "http://api.e2e.test";
