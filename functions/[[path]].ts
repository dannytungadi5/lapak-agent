// Cloudflare Pages Function: serves the whole Lapak Agent app on pages.dev.
// Env vars (X402_NETWORK, X402_API_KEY, SELLER_PAY_TO, PRICE_ATOMIC, AGENT_*,
// ATTRIBUTION_TAG) are set in the Pages project settings, never in the repo.
import { createApp } from "../src/app.js";

interface PagesContext {
  request: Request;
  env: Record<string, string | undefined>;
}

export const onRequest = (context: PagesContext) => {
  const { app } = createApp(context.env);
  return app.fetch(context.request);
};
