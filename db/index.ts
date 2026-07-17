import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function getDb() {
  if (!env.DB) {
    throw new Error(
      "The local D1-compatible `DB` binding is unavailable. Start the application through Wrangler with the production config."
    );
  }

  return drizzle(env.DB, { schema });
}
