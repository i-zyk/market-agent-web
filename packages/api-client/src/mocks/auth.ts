/**
 * mock 模式的固定测试用户与 mock token 工具（仅用于演示和测试）。
 *
 * R03 的模拟登录用 `createMockAccessToken` 生成 token，mock handler 用
 * `readMockTokenSubject` 从请求头的 token 里识别当前用户。mock token 是不签名的
 * JWT 形式字符串，不能用于真实后端。
 */

export interface MockUser {
	email: string;
	id: string;
	walletAddress: string;
}

/** 固定测试用户：种子数据中部分 Agent 和任务属于该用户。 */
export const MOCK_USER: Readonly<MockUser> = Object.freeze({
	id: "60000000-0000-4000-8000-000000000001",
	walletAddress: "0x7e57000000000000000000000000000000000001",
	email: "test.user@example.com",
});

const MOCK_TOKEN_HEADER = { alg: "none", typ: "JWT" } as const;
const MOCK_TOKEN_ISSUER = "market-agent-web-mock";
const JWT_SEGMENT_COUNT = 3;
const BASE64_PADDING = /[=]+$/u;

const encodeBase64Url = (value: string): string => {
	const bytes = new TextEncoder().encode(value);
	const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
		""
	);
	return btoa(binary)
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(BASE64_PADDING, "");
};

const decodeBase64Url = (value: string): string => {
	const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
	const binary = atob(base64);
	const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
	return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
};

/** 生成不签名的 mock token：`<header>.<payload>.`，payload 含 `sub`。 */
export const createMockAccessToken = (userId: string): string => {
	const header = encodeBase64Url(JSON.stringify(MOCK_TOKEN_HEADER));
	const payload = encodeBase64Url(
		JSON.stringify({ iss: MOCK_TOKEN_ISSUER, sub: userId })
	);
	return `${header}.${payload}.`;
};

/** 解析 mock token 的 `sub`（不校验签名）；格式不合法或缺少 `sub` 时返回 `null`。 */
export const readMockTokenSubject = (token: string): string | null => {
	const segments = token.split(".");
	const [, payloadSegment] = segments;
	if (segments.length !== JWT_SEGMENT_COUNT || !payloadSegment) {
		return null;
	}

	try {
		const payload: unknown = JSON.parse(decodeBase64Url(payloadSegment));
		if (typeof payload !== "object" || payload === null) {
			return null;
		}
		const subject = "sub" in payload ? payload.sub : undefined;
		return typeof subject === "string" && subject !== "" ? subject : null;
	} catch {
		return null;
	}
};
