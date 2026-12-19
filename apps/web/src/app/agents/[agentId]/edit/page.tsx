import { AuthGuard } from "@/components/auth/auth-guard";
import { RoutePlaceholder } from "@/components/route-placeholder";
import { messages } from "@/messages/en";

export const metadata = { title: messages.pages.editAgent };

const EditAgentPage = () => (
	<AuthGuard>
		<RoutePlaceholder title={messages.pages.editAgent} />
	</AuthGuard>
);

export default EditAgentPage;
