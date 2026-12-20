const ADDRESS_PREFIX_LENGTH = 6;
const ADDRESS_SUFFIX_LENGTH = 4;

export const shortenAddress = (address: string): string => {
	if (address.length <= ADDRESS_PREFIX_LENGTH + ADDRESS_SUFFIX_LENGTH) {
		return address;
	}
	return `${address.slice(0, ADDRESS_PREFIX_LENGTH)}…${address.slice(-ADDRESS_SUFFIX_LENGTH)}`;
};

const dateFormatter = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

/** 把 ISO 8601 时间格式化为本地时区的日期（如 `Dec 18, 2026`）；无法解析时原样返回。 */
export const formatDate = (iso: string): string => {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) {
		return iso;
	}
	return dateFormatter.format(date);
};

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
const calendarDateFormatter = new Intl.DateTimeFormat("en", {
	dateStyle: "medium",
	timeZone: "UTC",
});

/**
 * 把不带时间的日期（`YYYY-MM-DD`，如任务截止日期）格式化为 `Jan 15, 2027`。
 * 按 UTC 解析和格式化，任何时区都显示同一天；格式不对时原样返回。
 */
export const formatCalendarDate = (value: string): string => {
	if (!CALENDAR_DATE_PATTERN.test(value)) {
		return value;
	}
	const date = new Date(`${value}T00:00:00Z`);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return calendarDateFormatter.format(date);
};
