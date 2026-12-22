import { Suspense } from "react";

import { AuthGuard } from "@/components/auth/auth-guard";
import { UserCenter } from "@/components/me/user-center";
import { messages } from "@/messages/en";

export const metadata = { title: messages.pages.account };

// `UserCenter` 用 `useSearchParams` 读取 `?tab=`，需要放在 Suspense 里，页面其余部分照常静态渲染。
const AccountPage = () => (
	<AuthGuard>
		<Suspense fallback={null}>
			<UserCenter />
		</Suspense>
	</AuthGuard>
);

export default AccountPage;
