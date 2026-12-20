import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { getLocalToday } from "@/lib/date";

const originalTimeZone = process.env.TZ;

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
	process.env.TZ = originalTimeZone;
});

it("uses the local date east of UTC, where UTC is still on the previous day", () => {
	process.env.TZ = "Asia/Tokyo";
	vi.setSystemTime(new Date("2026-12-18T15:30:00Z"));

	expect(getLocalToday()).toBe("2026-12-19");
});

it("uses the local date west of UTC, where UTC is already on the next day", () => {
	process.env.TZ = "America/Los_Angeles";
	vi.setSystemTime(new Date("2026-12-19T03:00:00Z"));

	expect(getLocalToday()).toBe("2026-12-18");
});

it("pads single-digit months and days", () => {
	process.env.TZ = "UTC";
	vi.setSystemTime(new Date("2027-01-05T12:00:00Z"));

	expect(getLocalToday()).toBe("2027-01-05");
	expect(getLocalToday(new Date("2027-03-09T00:00:00Z"))).toBe("2027-03-09");
});
