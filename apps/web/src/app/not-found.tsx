import type { Metadata } from "next";

import { NotFoundState } from "@/components/not-found-state";
import { messages } from "@/messages/en";

export const metadata: Metadata = { title: messages.notFound.pageTitle };

const NotFound = () => <NotFoundState />;

export default NotFound;
