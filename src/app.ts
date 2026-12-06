import { Hono } from "hono";
import { paymentMiddleware, x402ResourceServer } from "@x402/hono";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { makeFacilitator } from "./x402-facilitator.js";
import { resolveConfig, type RuntimeEnv } from "./config.js";
import { generatePack, type PackRequest } from "./generator.js";
import { generatePackSmart } from "./llm.js";
import { registrationFile } from "./registration.js";
import { registerReceiptRoutes, savePack } from "./receipts.js";
import { registerSwapRoutes } from "./swap.js";

// Builds the whole app from a runtime env, so the same code serves Node
// (process.env) and Cloudflare Pages Functions (context.env).
export function createApp(env: RuntimeEnv) {
  const config = resolveConfig(env);
  const configured = Boolean(config.sellerPayTo);

  const server = new x402ResourceServer(makeFacilitator(config));
  server.register("eip155:*", new ExactEvmScheme());

  const app = new Hono();
  // Global body cap for every POST route (8 KB), incl. chunked bodies without content-length.
  app.use("*", async (c, next) => {
    if (c.req.method === "POST") {
      const cl = c.req.header("content-length");
      if (cl !== undefined && Number(cl) > 8192) return c.json({ error: "body too large" }, 413);
      if (cl === undefined && c.req.raw.body) {
        const buf = await c.req.raw.clone().arrayBuffer();
        if (buf.byteLength > 8192) return c.json({ error: "body too large" }, 413);
      }
    }
    return next();
  });
  if (configured) {
    const routes = {
      "POST /caption-pack": {
        accepts: [
          {
            scheme: "exact" as const,
            network: config.network,
            payTo: config.sellerPayTo!,
            price: {
              amount: config.priceAtomic,
              asset: config.asset.address,
              extra: { name: config.asset.name, version: config.asset.version },
            },
          },
        ],
        description:
          "7-day Instagram caption + hashtag pack for an Indonesian small business (UMKM). POST JSON: businessName, category, mainProduct, optional city, tone, promo, priceNote.",
      },
    };
    // Cheap guard before any payment work: refuse oversized briefs (4 KB).
    app.use("/caption-pack", async (c, next) => {
      if (c.req.method === "POST") {
        const cl = c.req.header("content-length");
        const tooBig = { error: "brief too large (max 4096 bytes)" };
        if (cl !== undefined && Number(cl) > 4096) return c.json(tooBig, 413);
        // No content-length (chunked): measure the real body size.
        if (cl === undefined && c.req.raw.body) {
          const buf = await c.req.raw.clone().arrayBuffer();
          if (buf.byteLength > 4096) return c.json(tooBig, 413);
        }
      }
      return next();
    });
    app.use(paymentMiddleware(routes, server)); // routes FIRST, then server
  }

  // Public API info: what this agent is, what it sells, how to buy.
  app.get("/api", (c) =>
    c.json({
      name: config.agent.name,
      description: config.agent.description,
      sells: "7-day Instagram caption + hashtag pack (Bahasa Indonesia) for UMKM",
      price: `${config.priceAtomic} base units of ${config.asset.symbol} on ${config.network}`,
      buy: "POST /caption-pack with an x402 payment header",
      registration: "/.well-known/agent-registration.json",
      status: configured ? "live" : "deployed, seller wallet pending",
    }),
  );

  registerReceiptRoutes(app, env as Record<string, unknown>, config.asset.address);
  registerSwapRoutes(app, env as Record<string, unknown>);

  app.get("/health", (c) => c.json({ ok: true, network: config.network }));

  // ERC-8004 registration file
  app.get("/.well-known/agent-registration.json", (c) =>
    c.json(registrationFile(config)),
  );

  // The paid endpoint. Before the seller wallet is configured, explain instead.
  if (!configured) {
    app.post("/caption-pack", (c) =>
      c.json(
        {
          error: "seller_not_configured",
          message:
            "Lapak Agent is deployed but its seller wallet is not configured yet. Set SELLER_PAY_TO and X402_API_KEY, then this endpoint sells caption packs over x402.",
        },
        503,
      ),
    );
    return { app, config };
  }
  app.post("/caption-pack", async (c) => {
    let body: PackRequest;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "JSON body required" }, 400);
    }
    const lim: [keyof PackRequest, number][] = [["businessName", 80], ["category", 40], ["mainProduct", 120], ["city", 60], ["promo", 200], ["priceNote", 80], ["signatureDish", 80], ["orderChannel", 40], ["openingHours", 80]];
    if (!body || typeof body !== "object" || Array.isArray(body)) return c.json({ error: "JSON object required" }, 400);
    for (const [k, n] of lim) {
      const v = (body as unknown as Record<string, unknown>)[k];
      if (v !== undefined && (typeof v !== "string" || v.length > n)) return c.json({ error: `${k} must be a string up to ${n} characters` }, 400);
    }
    const mi = (body as PackRequest).menuItems;
    if (mi !== undefined && (!Array.isArray(mi) || mi.length > 5 || mi.some((m) => typeof m !== "string" || m.length > 60))) return c.json({ error: "menuItems must be up to 5 strings of up to 60 characters" }, 400);
    try {
      const pack = await generatePackSmart(body, env, generatePack);
      // Stateless order link: the pack travels inside the URL fragment, so no
      // login and no server-side storage are needed. Anyone holding the link can reopen it.
      const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(pack))))
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const origin = new URL(c.req.url).origin;
      let orderUrl = `${origin}/order.html#${b64}`;
      try {
        const token = await savePack(env as Record<string, unknown>, pack, c.req.header("payment-signature") ?? c.req.header("x-payment"));
        if (token) orderUrl = `${origin}/receipt.html#${token}`;
      } catch {
        /* storage is optional: fall back to the stateless link */
      }
      return c.json({ ...pack, orderUrl });
    } catch (err) {
      return c.json({ error: (err as Error).message }, 400);
    }
  });

  return { app, config };
}
