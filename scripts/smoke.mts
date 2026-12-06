// Smoke test, no key needed. Local: npx tsx scripts/smoke.mts
// Remote: BASE=https://lapak-agent.pages.dev npx tsx scripts/smoke.mts
// Expects: GET /health 200; unpaid POST /caption-pack -> 402 with Celo mainnet USDT and the seller wallet.
const base = process.env.BASE;
const WANT = { network: "eip155:42220", asset: "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e", payTo: process.env.WANT_PAYTO ?? "" , amount: "990000" };
let call: (path: string, init?: RequestInit) => Promise<Response>;
if (base) call = (p, i) => fetch(base + p, i);
else {
  const { createApp } = await import("../src/app.js");
  const { app } = createApp(process.env as Record<string, string | undefined>);
  call = (p, i) => Promise.resolve(app.request(p, i));
}
const h = await call("/health"); console.log("health", h.status, await h.text());
const r = await call("/caption-pack", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ businessName: "Smoke", category: "makanan", mainProduct: "bakso" }) });
console.log("unpaid POST", r.status);
const hdr = r.headers.get("payment-required");
let body: any = null;
try { body = hdr ? JSON.parse(Buffer.from(hdr, "base64").toString()) : await r.json(); } catch { body = await r.text().catch(() => null); }
const acc = body?.accepts?.[0];
console.log(JSON.stringify(acc ?? body, null, 2));
const ok = r.status === 402 && acc?.network === WANT.network && String(acc?.asset).toLowerCase() === WANT.asset.toLowerCase() && String(acc?.amount ?? acc?.maxAmountRequired) === WANT.amount && (!WANT.payTo || String(acc?.payTo).toLowerCase() === WANT.payTo.toLowerCase());
console.log(ok ? "SMOKE OK" : "SMOKE FAIL");
process.exit(ok ? 0 : 1);
