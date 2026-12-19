import { AuthGuard } from "@/components/auth/auth-guard";
import { RoutePlaceholder } from "@/components/route-placeholder";
import { messages } from "@/messages/en";

export const metadata = { title: messages.pages.account };

const AccountPage = () => (
	<AuthGuard>
		<RoutePlaceholder title={messages.pages.account} />
	</AuthGuard>
);

export default AccountPage;
