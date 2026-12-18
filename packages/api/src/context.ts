import type { Session } from "@market-agent-web/auth";
import type { Database } from "@market-agent-web/db";

export type Context = {
  session: Session | null;
  db: Database;
};
