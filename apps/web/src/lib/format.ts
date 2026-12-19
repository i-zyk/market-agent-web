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
