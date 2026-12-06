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
  return Promise.resolve(app.fetch(context.request)).then((res) => {
    const h = new Headers(res.headers);
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Strict-Transport-Security", "max-age=31536000");
    h.set("X-Frame-Options", "DENY");
    h.set("Referrer-Policy", "strict-origin-when-cross-origin");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  });
};
