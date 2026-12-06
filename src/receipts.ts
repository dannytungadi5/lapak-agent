// Buyer receipts: a paid pack is kept for 7 days under an unguessable token, and a
// buyer can list their own purchases by proving wallet control with a plain
// signed message (no transaction, no approval). Everything here is a no-op when
// the PACKS KV binding is absent, so the paid flow never depends on it.
import type { Hono } from "hono";
import { verifyMessage, getAddress } from "viem";

export const TTL_SECONDS = 7 * 24 * 3600;
const CHECK_MAX_AGE_MS = 5 * 60 * 1000;
const AUTH_USED_TOPIC = "0x98de503528ee59b575ef0c0a2576a82497bfc029a5685b209e9ec333479b10a5"; // AuthorizationUsed(address,bytes32)

export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
}
type Env = Record<string, unknown>;
// Optional KV_PREFIX (set only on staging) keeps test records apart from real ones.
const kvOf = (env: Env): KV | null => {
  const k = env.PACKS as KV | undefined;
  if (!(k && typeof k.get === "function")) return null;
  const pre = typeof env.KV_PREFIX === "string" ? env.KV_PREFIX : "";
  if (!pre) return k;
  return { get: (key) => k.get(pre + key), put: (key, v, o) => k.put(pre + key, v, o) };
};

export interface Saved {
  pack: unknown;
  payer: string;
  nonce: string;
  paidAt: number;
  expiresAt: number;
  startBlock?: number;
  tx?: string;
}
export interface Index { tokens: { token: string; paidAt: number; expiresAt: number }[] }

export function newToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const isToken = (t: string) => /^[0-9a-f]{32}$/.test(t);

export function checkMessage(address: string, nonce: string, issuedAt: number): string {
  return [
    "Lapak Agent - purchase check",
    "",
    "This is a verification only. It is NOT a payment, sends no transaction and gives no approval.",
    `It proves you control ${address.toLowerCase()}.`,
    "",
    `Nonce: ${nonce}`,
    `Issued at: ${new Date(issuedAt).toISOString()}`,
  ].join("\n");
}

async function rpc(method: string, params: unknown[]): Promise<any> {
  const res = await fetch("https://forno.celo.org", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "lapak-agent" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return ((await res.json()) as any).result;
}

// Decode the buyer's x402 payment header (already verified by the payment middleware).
export function payerFromHeader(h: string | undefined): { payer: string; nonce: string } | null {
  if (!h) return null;
  try {
    const p = JSON.parse(atob(h));
    const a = p?.payload?.authorization;
    if (!a?.from || !a?.nonce) return null;
    return { payer: getAddress(a.from), nonce: String(a.nonce).toLowerCase() };
  } catch {
    return null;
  }
}

export async function savePack(env: Env, pack: unknown, h: string | undefined): Promise<string | null> {
  const kv = kvOf(env);
  const who = payerFromHeader(h);
  if (!kv || !who) return null;
  const token = newToken();
  const now = Date.now();
  let startBlock: number | undefined;
  try { startBlock = parseInt(await rpc("eth_blockNumber", []), 16); } catch { /* optional */ }
  const rec: Saved = { pack, payer: who.payer, nonce: who.nonce, paidAt: now, expiresAt: now + TTL_SECONDS * 1000, startBlock };
  await kv.put(`pack:${token}`, JSON.stringify(rec), { expirationTtl: TTL_SECONDS });
  const idxKey = `payer:${who.payer.toLowerCase()}`;
  const old: Index = JSON.parse((await kv.get(idxKey)) ?? '{"tokens":[]}');
  const tokens = [...old.tokens.filter((t) => t.expiresAt > now), { token, paidAt: now, expiresAt: rec.expiresAt }];
  await kv.put(idxKey, JSON.stringify({ tokens }), { expirationTtl: TTL_SECONDS });
  return token;
}

// Settlement proof: the USDT contract emits AuthorizationUsed(payer, nonce) when the
// transfer clears. Look it up on chain (and return the tx hash).
export async function findSettlement(rec: Saved, usdt: string): Promise<string | null> {
  if (rec.tx) return rec.tx;
  if (!rec.startBlock) return null;
  const from = rec.startBlock - 20;
  const latest = parseInt(await rpc("eth_blockNumber", []).catch(() => "0x0"), 16);
  if (!latest) return null;
  const logs = await rpc("eth_getLogs", [{
    fromBlock: "0x" + from.toString(16),
    toBlock: "0x" + Math.min(from + 4500, latest).toString(16),
    address: usdt,
    topics: [AUTH_USED_TOPIC, "0x" + "0".repeat(24) + rec.payer.slice(2).toLowerCase(), rec.nonce],
  }]).catch(() => null);
  return logs && logs[0] ? (logs[0].transactionHash as string) : null;
}

async function cacheTx(kv: KV, key: string, rec: Saved, usdt: string): Promise<string | null> {
  const had = rec.tx;
  const tx = await findSettlement(rec, usdt);
  if (tx && !had) {
    const left = Math.floor((rec.expiresAt - Date.now()) / 1000);
    if (left > 60) await kv.put(key, JSON.stringify({ ...rec, tx }), { expirationTtl: left }).catch(() => {});
  }
  return tx;
}

export function registerReceiptRoutes(app: Hono, env: Env, usdt: string) {
  const noStore = { "cache-control": "no-store", "x-robots-tag": "noindex" };
  app.get("/api/receipt/:token", async (c) => {
    const kv = kvOf(env);
    const token = c.req.param("token");
    if (!kv || !isToken(token)) return c.json({ error: "not_found" }, 404, noStore);
    const raw = await kv.get(`pack:${token}`);
    if (!raw) return c.json({ error: "expired_or_not_found" }, 404, noStore);
    const rec: Saved = JSON.parse(raw);
    if (rec.expiresAt < Date.now()) return c.json({ error: "expired_or_not_found" }, 404, noStore);
    const tx = await cacheTx(kv, `pack:${token}`, rec, usdt);
    return c.json({ pack: rec.pack, paidAt: rec.paidAt, expiresAt: rec.expiresAt, tx: tx ?? null, settled: Boolean(tx) }, 200, noStore);
  });

  app.post("/api/check", async (c) => {
    const kv = kvOf(env);
    if (!kv) return c.json({ error: "storage_not_enabled" }, 503, noStore);
    let b: { address?: string; nonce?: string; issuedAt?: number; signature?: string };
    try { b = await c.req.json(); } catch { return c.json({ error: "bad_json" }, 400, noStore); }
    if (!b.address || !b.nonce || !b.issuedAt || !b.signature || !/^[0-9a-f]{16,64}$/i.test(b.nonce))
      return c.json({ error: "bad_request" }, 400, noStore);
    let addr: string;
    try { addr = getAddress(b.address); } catch { return c.json({ error: "bad_address" }, 400, noStore); }
    const age = Date.now() - Number(b.issuedAt);
    if (!(age >= -30_000 && age <= CHECK_MAX_AGE_MS)) return c.json({ error: "message_too_old" }, 400, noStore);
    const ok = await verifyMessage({ address: addr as `0x${string}`, message: checkMessage(addr, b.nonce, Number(b.issuedAt)), signature: b.signature as `0x${string}` }).catch(() => false);
    if (!ok) return c.json({ error: "bad_signature" }, 401, noStore);
    const nk = `nonce:${b.nonce.toLowerCase()}`;
    if (await kv.get(nk)) return c.json({ error: "nonce_used" }, 401, noStore);
    await kv.put(nk, "1", { expirationTtl: 900 });
    const idx: Index = JSON.parse((await kv.get(`payer:${addr.toLowerCase()}`)) ?? '{"tokens":[]}');
    const now = Date.now();
    const out: unknown[] = [];
    for (const t of idx.tokens.filter((x) => x.expiresAt > now)) {
      const raw = await kv.get(`pack:${t.token}`);
      if (!raw) continue;
      const rec: Saved = JSON.parse(raw);
      const tx = await cacheTx(kv, `pack:${t.token}`, rec, usdt);
      if (!tx) continue; // only purchases that cleared on chain
      out.push({ token: t.token, paidAt: rec.paidAt, expiresAt: rec.expiresAt, tx, pack: rec.pack });
    }
    return c.json({ address: addr, purchases: out }, 200, noStore);
  });
}
