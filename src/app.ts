import { Hono } from "hono";
import { paymentMiddleware, x402ResourceServer } from "@x402/hono";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { makeFacilitator } from "./x402-facilitator.js";
import { resolveConfig, type RuntimeEnv } from "./config.js";
import { generatePack, type PackRequest } from "./generator.js";
import { registrationFile } from "./registration.js";

// Builds the whole app from a runtime env, so the same code serves Node
// (process.env) and Cloudflare Pages Functions (context.env).
export function createApp(env: RuntimeEnv) {
  const config = resolveConfig(env);
  if (!config.sellerPayTo) {
    throw new Error("SELLER_PAY_TO is required (public address that receives payments).");
  }

  const server = new x402ResourceServer(makeFacilitator(config));
  server.register("eip155:*", new ExactEvmScheme());

  const routes = {
    "POST /caption-pack": {
      accepts: [
        {
          scheme: "exact",
          network: config.network,
          payTo: config.sellerPayTo,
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

  const app = new Hono();
  app.use(paymentMiddleware(routes, server)); // routes FIRST, then server

  // Public landing: what this agent is, what it sells, how to buy.
  app.get("/", (c) =>
    c.json({
      name: config.agent.name,
      description: config.agent.description,
      sells: "7-day Instagram caption + hashtag pack (Bahasa Indonesia) for UMKM",
      price: `${config.priceAtomic} base units of ${config.asset.symbol} on ${config.network}`,
      buy: "POST /caption-pack with an x402 payment header",
      registration: "/.well-known/agent-registration.json",
    }),
  );

  app.get("/health", (c) => c.json({ ok: true, network: config.network }));

  // ERC-8004 registration file
  app.get("/.well-known/agent-registration.json", (c) =>
    c.json(registrationFile(config)),
  );

  // The paid endpoint.
  app.post("/caption-pack", async (c) => {
    let body: PackRequest;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "JSON body required" }, 400);
    }
    try {
      const pack = generatePack(body);
      return c.json(pack);
    } catch (err) {
      return c.json({ error: (err as Error).message }, 400);
    }
  });

  return { app, config };
}
