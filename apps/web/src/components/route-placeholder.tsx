import { messages } from "@/messages/en";

export const RoutePlaceholder = ({ title }: { title: string }) => (
	<section className="container mx-auto max-w-7xl px-4 py-8">
		<h1 className="text-2xl font-semibold">{title}</h1>
		<p className="text-muted-foreground mt-2 text-sm">
			{messages.pages.comingSoon}
		</p>
	</section>
);
