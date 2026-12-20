import { expect, it } from "vitest";

import { formatCalendarDate, formatDate, shortenAddress } from "@/lib/format";

it("keeps the first six and last four characters of a wallet address", () => {
	expect(shortenAddress("0x12ab34567890abcdef1234567890abcdef1289cd")).toBe(
		"0x12ab…89cd"
	);
});

it("keeps short and empty addresses unchanged", () => {
	expect(shortenAddress("0x12ab89cd")).toBe("0x12ab89cd");
	expect(shortenAddress("0x12ab")).toBe("0x12ab");
	expect(shortenAddress("")).toBe("");
});

it("formats an ISO 8601 timestamp as a medium English date", () => {
	// formatDate 按本地时区显示日期：用本地时间的当天中午构造输入，任何时区下都是同一天。
	const localNoon = new Date(2026, 11, 18, 12).toISOString();
	expect(formatDate(localNoon)).toBe("Dec 18, 2026");
});

it("returns unparseable input unchanged", () => {
	expect(formatDate("not-a-date")).toBe("not-a-date");
});

it("formats a calendar date as the same day in every time zone", () => {
	expect(formatCalendarDate("2027-01-15")).toBe("Jan 15, 2027");
	expect(formatCalendarDate("2026-12-31")).toBe("Dec 31, 2026");
});

it("returns malformed calendar dates unchanged", () => {
	expect(formatCalendarDate("2027-13-45")).toBe("2027-13-45");
	expect(formatCalendarDate("Jan 15")).toBe("Jan 15");
});
