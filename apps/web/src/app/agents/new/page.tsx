import { AuthGuard } from "@/components/auth/auth-guard";
import { RoutePlaceholder } from "@/components/route-placeholder";
import { messages } from "@/messages/en";

export const metadata = { title: messages.pages.newAgent };

const NewAgentPage = () => (
	<AuthGuard>
		<RoutePlaceholder title={messages.pages.newAgent} />
	</AuthGuard>
);

export default NewAgentPage;
