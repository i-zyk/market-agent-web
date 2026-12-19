"use client";

import { useEffect, useState } from "react";

export const useDebouncedValue = <Value>(
	value: Value,
	delay: number
): Value => {
	const [debouncedValue, setDebouncedValue] = useState(() => value);

	useEffect(() => {
		const timer = window.setTimeout(
			() => setDebouncedValue(() => value),
			delay
		);
		return () => window.clearTimeout(timer);
	}, [delay, value]);

	return debouncedValue;
};
