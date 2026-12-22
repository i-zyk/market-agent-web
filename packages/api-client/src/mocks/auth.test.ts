import { expect, it } from "vitest";

import { createMockAccessToken, MOCK_USER, readMockTokenSubject } from "./auth";

const encodeSegment = (value: string): string =>
	Buffer.from(value, "utf8").toString("base64url");

const HEADER_SEGMENT = encodeSegment(JSON.stringify({ alg: "none" }));

const tokenWithPayload = (payload: string): string =>
	`${HEADER_SEGMENT}.${encodeSegment(payload)}.`;

it("reads back the subject of a generated mock token", () => {
	const token = createMockAccessToken(MOCK_USER.id);

	expect(readMockTokenSubject(token)).toBe(MOCK_USER.id);
	expect(createMockAccessToken(MOCK_USER.id)).toBe(token);
});

it("supports non-ASCII subjects", () => {
	expect(readMockTokenSubject(createMockAccessToken("用户-1"))).toBe("用户-1");
});

it.each([
	["an empty string", ""],
	["a single segment", "not-a-token"],
	["two segments", `${HEADER_SEGMENT}.${encodeSegment('{"sub":"user"}')}`],
	["four segments", `${tokenWithPayload('{"sub":"user"}')}.extra`],
	["an empty payload", `${HEADER_SEGMENT}..`],
	["a payload that is not base64url", `${HEADER_SEGMENT}.***.`],
	["a payload that is not JSON", tokenWithPayload("not json")],
	["a payload that is not an object", tokenWithPayload('"user"')],
	["a null payload", tokenWithPayload("null")],
	["a payload without sub", tokenWithPayload('{"iss":"mock"}')],
	["an empty sub", tokenWithPayload('{"sub":""}')],
	["a non-string sub", tokenWithPayload('{"sub":1}')],
])("returns null for %s", (_description, token) => {
	expect(readMockTokenSubject(token)).toBeNull();
});
