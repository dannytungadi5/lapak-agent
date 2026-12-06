// Node entry for local development and testing.
// Production hosting is the Cloudflare Pages Function in functions/[[path]].ts.
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";

const { app, config } = createApp(process.env as Record<string, string | undefined>);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(
    `${config.agent.name} listening on :${info.port} (${config.network}, ${config.asset.symbol}, price ${config.priceAtomic} atomic)`,
  );
});
