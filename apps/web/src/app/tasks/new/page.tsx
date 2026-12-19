import { AuthGuard } from "@/components/auth/auth-guard";
import { RoutePlaceholder } from "@/components/route-placeholder";
import { messages } from "@/messages/en";

export const metadata = { title: messages.pages.newTask };

const NewTaskPage = () => (
	<AuthGuard>
		<RoutePlaceholder title={messages.pages.newTask} />
	</AuthGuard>
);

export default NewTaskPage;
