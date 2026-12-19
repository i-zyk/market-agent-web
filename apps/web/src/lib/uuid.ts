/** 接口里的 ID 都是 UUID（openapi.yaml 中 `format: uuid`）；不限定版本，兼容后端改用 v7 等。 */
const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export const isUuid = (value: string): boolean => UUID_PATTERN.test(value);
