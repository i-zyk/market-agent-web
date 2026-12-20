/**
 * 按需求确认的口径计算字数：去掉首尾空白后按 Unicode 码点计数，中英文、emoji 都算 1 个字。
 * 与 openapi.yaml `AgentInput` 的说明和 mock 校验一致；口径调整时只改这里。
 */
export const countChars = (value: string): number =>
	Array.from(value.trim()).length;
