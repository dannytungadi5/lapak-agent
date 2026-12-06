// Cloudflare Pages Function: serves the Lapak Agent API on pages.dev.
// Static assets (landing page, logo) are served by Pages; the Function only
// handles API paths. Env vars (X402_NETWORK, X402_API_KEY, SELLER_PAY_TO,
// PRICE_ATOMIC, AGENT_*, ATTRIBUTION_TAG) live in the Pages project settings,
// never in the repo.
import { createApp } from "../src/app.js";

interface PagesContext {
  request: Request;
  env: Record<string, string | undefined>;
  next: () => Promise<Response>;
}

const API_PATHS = new Set([
  "/api",
  "/health",
  "/caption-pack",
  "/.well-known/agent-registration.json",
]);

export const onRequest = (context: PagesContext) => {
  const { pathname } = new URL(context.request.url);
  if (!API_PATHS.has(pathname) && !pathname.startsWith("/api/receipt/") && pathname !== "/api/check" && !pathname.startsWith("/api/swap/")) {
    return context.next();
  }
  const { app } = createApp(context.env);
  return app.fetch(context.request);
};
