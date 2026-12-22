import { Suspense } from "react";

import { AuthGuard } from "@/components/auth/auth-guard";
import { CreateTaskPage } from "@/components/task/create-task-page";
import { messages } from "@/messages/en";

export const metadata = { title: messages.pages.newTask };

const NewTaskPage = () => (
	<AuthGuard>
		<Suspense fallback={null}>
			<CreateTaskPage />
		</Suspense>
	</AuthGuard>
);

export default NewTaskPage;
