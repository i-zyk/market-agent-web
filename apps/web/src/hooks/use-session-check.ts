"use client";

import { getSessionAccount } from "@/lib/auth/session-account";

/** 判断请求返回时，当前登录账号是否仍是发起请求时的账号。 */
export type SessionCheck = () => boolean;

/**
 * 记下发起请求时的登录账号，返回的函数在请求返回后判断结果是否还属于当前会话。
 *
 * `ApiAuthBridge` 在账号变化（登出或换号）时清空缓存，但不会取消进行中的请求；
 * 迟到的响应如果照常写缓存，会把上一个账号的数据（如作者才能看的接口地址）留给新账号。
 * 登录完成的回调可能先于登录状态的重新渲染执行，那时记不到账号（`null`），
 * 只要求请求返回时仍是登录状态。
 */
const startSessionCheck = (): SessionCheck => {
	const submitted = getSessionAccount();
	return () => {
		const current = getSessionAccount();
		if (current === null) {
			return false;
		}
		return submitted === null || submitted === current;
	};
};

/**
 * 账号读自 `ApiAuthBridge` 维护的会话记录，而不是本组件的渲染结果：发起请求的组件在请求返回前被卸载时，
 * 仍能判断出登出或换号。
 */
export const useSessionCheck = (): (() => SessionCheck) => startSessionCheck;
