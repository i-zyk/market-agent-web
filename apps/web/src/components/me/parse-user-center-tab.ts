export const USER_CENTER_TABS = [
	"tasks",
	"agents",
	"in-use",
	"wallet",
] as const;

export type UserCenterTab = (typeof USER_CENTER_TABS)[number];

export const DEFAULT_USER_CENTER_TAB: UserCenterTab = "tasks";

export const isUserCenterTab = (value: unknown): value is UserCenterTab =>
	USER_CENTER_TABS.some((tab) => tab === value);

/** 读取 `?tab=` 的值；缺少或不是四个标签之一时回落到 My Tasks（R09-AC1）。 */
export const parseUserCenterTab = (value: string | null): UserCenterTab =>
	isUserCenterTab(value) ? value : DEFAULT_USER_CENTER_TAB;
