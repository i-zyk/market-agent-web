import { afterEach, expect, it, vi } from "vitest";

import {
	ApiError,
	NETWORK_ERROR_CODE,
	NETWORK_ERROR_STATUS,
} from "./api-error";
import {
	configureApiClient,
	customFetch,
	resetApiClientConfig,
} from "./custom-fetch";

const API_BASE_URL = "https://api.example.com";
const ACCESS_TOKEN = "access-token";

type FetchArgs = [input: string, init: RequestInit];

const mockFetch = (
	respond: (...args: FetchArgs) => Promise<Response> | Response
) => {
	const fetchMock = vi.fn<(...args: FetchArgs) => Promise<Response>>(
		async (...args) => await respond(...args)
	);
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
};

const jsonResponse = (body: unknown, status = 200): Response =>
	Response.json(body, { status });

const requestHeaders = (fetchMock: ReturnType<typeof mockFetch>): Headers => {
	const init = fetchMock.mock.calls[0]?.[1];
	return new Headers(init?.headers);
};

/**
 * 响应体在读取时出错的响应（模拟连接中断或读取时被取消）。
 * `highWaterMark: 0` 让 `pull` 只在读取方真正开始读响应体时才执行；默认值 1 会在构造时就预读，
 * 取消会发生在 fetch 返回之前，测不到「读取响应体期间被取消」。
 */
const responseWithFailingBody = (
	status: number,
	onRead: () => unknown
): Response =>
	new Response(
		new ReadableStream(
			{
				pull: (controller) => {
					controller.error(onRead());
				},
			},
			{ highWaterMark: 0 }
		),
		{ status }
	);

afterEach(() => {
	vi.unstubAllGlobals();
	resetApiClientConfig();
});

it("prefixes the configured base URL without duplicate slashes", async () => {
	const fetchMock = mockFetch(() => jsonResponse({ ok: true }));
	configureApiClient({ baseUrl: `${API_BASE_URL}//` });

	await expect(customFetch("/api/v1/categories")).resolves.toEqual({
		ok: true,
	});
	expect(fetchMock.mock.calls[0]?.[0]).toBe(
		`${API_BASE_URL}/api/v1/categories`
	);
});

it("sends a Bearer token when one is available", async () => {
	const fetchMock = mockFetch(() => jsonResponse({}));
	configureApiClient({ getAccessToken: async () => ACCESS_TOKEN });

	await customFetch("/api/v1/me/agents");

	expect(requestHeaders(fetchMock).get("Authorization")).toBe(
		`Bearer ${ACCESS_TOKEN}`
	);
});

it.each([
	["null", null],
	["an empty string", ""],
])("omits Authorization when the token is %s", async (_description, token) => {
	const fetchMock = mockFetch(() => jsonResponse({}));
	configureApiClient({ getAccessToken: () => token });

	await customFetch("/api/v1/agents");

	expect(requestHeaders(fetchMock).has("Authorization")).toBe(false);
});

it("keeps the configured base URL when only the token getter changes", async () => {
	const fetchMock = mockFetch(() => jsonResponse({}));
	configureApiClient({ baseUrl: API_BASE_URL });
	configureApiClient({ getAccessToken: () => ACCESS_TOKEN });

	await customFetch("/api/v1/agents");

	expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API_BASE_URL}/api/v1/agents`);
	expect(requestHeaders(fetchMock).get("Authorization")).toBe(
		`Bearer ${ACCESS_TOKEN}`
	);
});

it("returns undefined for 204 responses", async () => {
	mockFetch(() => new Response(null, { status: 204 }));

	await expect(
		customFetch("/api/v1/me/used-agents/1")
	).resolves.toBeUndefined();
});

it("throws ApiError with the error body and valid field errors", async () => {
	mockFetch(() =>
		jsonResponse(
			{
				code: "validation_failed",
				message: "Some fields are invalid.",
				fieldErrors: [
					{ field: "name", message: "Name is too short." },
					{ field: "budget" },
				],
			},
			400
		)
	);

	const error = await customFetch("/api/v1/agents").catch(
		(caught: unknown) => caught
	);

	expect(error).toBeInstanceOf(ApiError);
	expect(error).toMatchObject({
		status: 400,
		code: "validation_failed",
		message: "Some fields are invalid.",
		fieldErrors: [{ field: "name", message: "Name is too short." }],
	});
});

it("throws http_<status> for error bodies that are not JSON", async () => {
	mockFetch(() => new Response("<html>Bad gateway</html>", { status: 502 }));

	await expect(customFetch("/api/v1/agents")).rejects.toMatchObject({
		name: "ApiError",
		status: 502,
		code: "http_502",
	});
});

it("throws network_error when the request fails", async () => {
	const cause = new TypeError("fetch failed");
	mockFetch(() => {
		throw cause;
	});

	await expect(customFetch("/api/v1/agents")).rejects.toMatchObject({
		name: "ApiError",
		status: NETWORK_ERROR_STATUS,
		code: NETWORK_ERROR_CODE,
		cause,
	});
});

it("throws network_error when reading a 2xx body is interrupted", async () => {
	mockFetch(() =>
		responseWithFailingBody(200, () => new TypeError("terminated"))
	);

	await expect(customFetch("/api/v1/agents")).rejects.toMatchObject({
		name: "ApiError",
		status: NETWORK_ERROR_STATUS,
		code: NETWORK_ERROR_CODE,
	});
});

it.each([
	["a successful", 200],
	["an error", 500],
])(
	"rethrows AbortError when reading %s response body is cancelled",
	async (_description, status) => {
		const controller = new AbortController();
		const abortError = new DOMException("Aborted", "AbortError");
		mockFetch(() =>
			responseWithFailingBody(status, () => {
				controller.abort(abortError);
				return abortError;
			})
		);

		await expect(
			customFetch("/api/v1/agents", { signal: controller.signal })
		).rejects.toBe(abortError);
	}
);
