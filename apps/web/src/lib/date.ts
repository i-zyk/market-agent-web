const pad = (value: number): string => String(value).padStart(2, "0");

/**
 * 用户浏览器本地时区的「今天」，格式 `YYYY-MM-DD`（与原生日期控件和 `TaskInput.deadline` 相同）。
 * 只取本地的年月日，不经过 `toISOString`（那会先换算成 UTC，在 UTC 以东的时区凌晨得到前一天）。
 */
export const getLocalToday = (now: Date = new Date()): string =>
	`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
