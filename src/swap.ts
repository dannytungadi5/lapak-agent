// Operator swap helper: a same-origin proxy to Textile FX RFQ v2 for ONE fixed pair
// and ONE fixed size (1.00 USDT -> IDRX on Celo). No keys live here: the browser wallet
// signs the proof of control and both transactions. Enabled only when SWAP_ENABLED=1.
import type { Hono } from "hono";
import { toDataSuffix } from "@celo/attribution-tags";
import { verifyTypedData } from "viem";

const API = "https://api.textilecredit.com/v2";
const CHAIN_ID = 42220;
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const IDRX = "0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22";
const AMOUNT = "1000000"; // 1.00 USDT (6 decimals)
const TAGS = ["celo_2ce9366aa9ec", "celo_0dab2b354903"];
const TAG = TAGS.join(",");
const ADDR = /^0x[0-9a-fA-F]{40}$/;

type Env = Record<string, unknown>;

export function registerSwapRoutes(app: Hono, env: Env) {
  const h = { "cache-control": "no-store", "x-robots-tag": "noindex" };
  const on = () => env.SWAP_ENABLED === "1";
  const call = async (path: string, body: unknown, extra?: Record<string, string>) => {
    const res = await fetch(API + path, {
      method: "POST",
      headers: { "content-type": "application/json", ...extra },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, text };
  };
  app.get("/api/swap/config", (c) =>
    on()
      ? c.json({ chainId: CHAIN_ID, sellToken: USDT, buyToken: IDRX, sellAmount: AMOUNT, tag: TAG, suffix: toDataSuffix(TAGS) }, 200, h)
      : c.json({ error: "not_found" }, 404, h),
  );
  const trim = (t: string): string => {
    try { const j = JSON.parse(t); const d = j.data ?? j; return JSON.stringify({ data: { status: "preview", buyAmount: d.buyAmount, feeAmount: d.feeAmount } }); } catch { return t; }
  };
  app.post("/api/swap/preview", async (c) => {
    if (!on()) return c.json({ error: "not_found" }, 404, h);
    const key = new Request("https://cache.local/swap-preview");
    const cache = (globalThis as unknown as { caches?: { default?: any } }).caches?.default;
    const hit = cache ? await cache.match(key).catch(() => undefined) : undefined;
    if (hit) return new Response(trim(await hit.text()), { status: 200, headers: { ...h, "content-type": "application/json" } });
    const r = await call("/rfq/preview", { chainId: CHAIN_ID, sellToken: USDT, buyToken: IDRX, sellAmount: AMOUNT });
    if (r.status === 200 && cache) await cache.put(key, new Response(r.text, { headers: { "cache-control": "max-age=30" } })).catch(() => undefined);
    return new Response(r.status === 200 ? trim(r.text) : r.text, { status: r.status, headers: { ...h, "content-type": "application/json" } });
  });
  app.post("/api/swap/quote", async (c) => {
    if (!on()) return c.json({ error: "not_found" }, 404, h);
    let b: { taker?: string; takerProof?: unknown };
    try { b = await c.req.json(); } catch { return c.json({ error: "bad_json" }, 400, h); }
    if (!b.taker || !ADDR.test(b.taker) || !b.takerProof) return c.json({ error: "taker_and_takerProof_required" }, 400, h);
    // Check the proof of control here first, so junk never reaches Textile.
    const tp = b.takerProof as { nonce?: string; issuedAt?: number; signature?: string };
    if (!tp.signature || !/^0x[0-9a-fA-F]{64}$/.test(tp.nonce ?? "") || typeof tp.issuedAt !== "number" || Math.abs(Date.now() - tp.issuedAt) > 60_000) return c.json({ error: "bad_or_stale_proof" }, 400, h);
    let okSig = false;
    try {
      okSig = await verifyTypedData({
        address: b.taker as `0x${string}`,
        domain: { name: "Textile Taker Control", version: "1", chainId: CHAIN_ID },
        types: { TakerControl: [{ name: "taker", type: "address" }, { name: "chainId", type: "uint256" }, { name: "nonce", type: "bytes32" }, { name: "issuedAt", type: "uint256" }] },
        primaryType: "TakerControl",
        message: { taker: b.taker as `0x${string}`, chainId: BigInt(CHAIN_ID), nonce: tp.nonce as `0x${string}`, issuedAt: BigInt(tp.issuedAt) },
        signature: tp.signature as `0x${string}`,
      });
    } catch { okSig = false; }
    if (!okSig) return c.json({ error: "proof_signature_invalid" }, 400, h);
    const r = await call("/rfq/request", { chainId: CHAIN_ID, sellToken: USDT, buyToken: IDRX, sellAmount: AMOUNT, taker: b.taker, takerProof: b.takerProof });
    return new Response(r.text, { status: r.status, headers: { ...h, "content-type": "application/json" } });
  });
  app.post("/api/swap/submit/:id", async (c) => {
    if (!on()) return c.json({ error: "not_found" }, 404, h);
    const id = c.req.param("id");
    const claim = c.req.header("x-rfq-claim");
    let b: { txHash?: string };
    try { b = await c.req.json(); } catch { return c.json({ error: "bad_json" }, 400, h); }
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !claim || !/^0x[0-9a-fA-F]{64}$/.test(b.txHash ?? "")) return c.json({ error: "bad_request" }, 400, h);
    const r = await call(`/rfq/${id}/submit`, { txHash: b.txHash }, { "X-Rfq-Claim": claim });
    return new Response(r.text, { status: r.status, headers: { ...h, "content-type": "application/json" } });
  });
}
