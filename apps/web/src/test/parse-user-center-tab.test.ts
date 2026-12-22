import { expect, it } from "vitest";

import {
	parseUserCenterTab,
	USER_CENTER_TABS,
} from "@/components/me/parse-user-center-tab";

it("keeps each of the four valid tabs", () => {
	expect(USER_CENTER_TABS).toEqual(["tasks", "agents", "in-use", "wallet"]);
	for (const tab of USER_CENTER_TABS) {
		expect(parseUserCenterTab(tab)).toBe(tab);
	}
});

it("falls back to tasks when the tab is missing or unknown", () => {
	expect(parseUserCenterTab(null)).toBe("tasks");
	expect(parseUserCenterTab("")).toBe("tasks");
	expect(parseUserCenterTab("Agents")).toBe("tasks");
	expect(parseUserCenterTab("settings")).toBe("tasks");
	expect(parseUserCenterTab("in_use")).toBe("tasks");
});
