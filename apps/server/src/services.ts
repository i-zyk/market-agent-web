import { createAuth } from "@market-agent-web/auth";
import { createPrismaClient } from "@market-agent-web/db";

import { ENV } from "./env.server";

export const db = createPrismaClient(ENV);
export const auth = createAuth(ENV, db);
