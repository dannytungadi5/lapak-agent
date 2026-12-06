import { Hono } from "hono";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { registerReceiptRoutes, savePack, checkMessage, findSettlement } from "../src/receipts.js";
const store = new Map<string, string>();
const PACKS = { get: async (k: string) => store.get(k) ?? null, put: async (k: string, v: string) => { store.set(k, v); } };
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const app = new Hono(); registerReceiptRoutes(app, { PACKS }, USDT);
// 1. real settled tx on chain: payer 0x4445.., find its AuthorizationUsed log
const rpc = async (m: string, p: unknown[]) => ((await (await fetch("https://forno.celo.org", { method: "POST", headers: { "content-type": "application/json", "user-agent": "t" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) })).json()) as any).result;
const rc = await rpc("eth_getTransactionReceipt", ["0x2bf3f22e709de47a57fe0a008c0d3daf66eb00f543522a36cfa39ae75a9bf4f4"]);
const au = rc.logs.find((l: any) => l.topics[0] === "0x98de503528ee59b575ef0c0a2576a82497bfc029a5685b209e9ec333479b10a5");
const payer = "0x44456bfeEd7Cb0766d87f23312B4a011cbe0bBE3";
const tx = await findSettlement({ pack: {}, payer, nonce: au.topics[2], paidAt: 0, expiresAt: 0, startBlock: 84662131 - 2 }, USDT);
console.log("findSettlement real tx:", tx === "0x2bf3f22e709de47a57fe0a008c0d3daf66eb00f543522a36cfa39ae75a9bf4f4" ? "OK" : "FAIL " + tx);
const none = await findSettlement({ pack: {}, payer, nonce: "0x" + "11".repeat(32), paidAt: 0, expiresAt: 0, startBlock: 84662131 - 2 }, USDT);
console.log("unknown nonce:", none === null ? "OK null" : "FAIL");
// 2. save + token read
const acct = privateKeyToAccount(generatePrivateKey());
const hdr = btoa(JSON.stringify({ payload: { authorization: { from: acct.address, nonce: "0x" + "22".repeat(32) } } }));
const token = await savePack({ PACKS }, { days: [{ day: 1 }] }, hdr);
console.log("token", token?.length, /^[0-9a-f]{32}$/.test(token!) ? "OK" : "FAIL");
let r = await app.request("/api/receipt/" + token); console.log("receipt GET", r.status, r.headers.get("cache-control"));
r = await app.request("/api/receipt/" + "0".repeat(32)); console.log("unknown token", r.status);
r = await app.request("/api/receipt/not-a-token"); console.log("bad token", r.status);
// 3. check flow
const sign = async (key: typeof acct, nonce: string, issuedAt: number, addr = key.address) => key.signMessage({ message: checkMessage(addr, nonce, issuedAt) });
const post = (b: object) => app.request("/api/check", { method: "POST", body: JSON.stringify(b) });
let n = "a".repeat(32), t0 = Date.now();
r = await post({ address: acct.address, nonce: n, issuedAt: t0, signature: await sign(acct, n, t0) }); console.log("check own wallet (unsettled hidden)", r.status, JSON.stringify(await r.json()));
r = await post({ address: acct.address, nonce: n, issuedAt: t0, signature: await sign(acct, n, t0) }); console.log("replay nonce", r.status);
const other = privateKeyToAccount(generatePrivateKey()); n = "b".repeat(32);
r = await post({ address: acct.address, nonce: n, issuedAt: t0, signature: await sign(other, n, t0, acct.address) }); console.log("wrong signer", r.status);
n = "c".repeat(32); r = await post({ address: acct.address, nonce: n, issuedAt: t0 - 10 * 60000, signature: await sign(acct, n, t0 - 10 * 60000) }); console.log("old message", r.status);
// 4. expiry
const key = [...store.keys()].find((k) => k.startsWith("pack:"))!; const rec = JSON.parse(store.get(key)!); rec.expiresAt = Date.now() - 1; store.set(key, JSON.stringify(rec));
r = await app.request("/api/receipt/" + token); console.log("expired", r.status);
