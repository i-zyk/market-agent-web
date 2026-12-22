import { CreateAgentPage } from "@/components/agent/create-agent-page";
import { AuthGuard } from "@/components/auth/auth-guard";
import { messages } from "@/messages/en";

export const metadata = { title: messages.pages.newAgent };

const NewAgentPage = () => (
	<AuthGuard>
		<CreateAgentPage />
	</AuthGuard>
);

export default NewAgentPage;
