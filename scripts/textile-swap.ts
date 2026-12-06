// Convert USDT -> IDRX (or back) on Textile FX, Celo mainnet, RFQ v2.
// Dry-run by default (preview only). Pass --broadcast to request a firm quote
// and send the transactions. The attribution suffix is appended to both the
// approval and swap calldata before broadcasting.
//
// Usage:
//   npm run swap -- --sell usdt --amount 5            # preview only
//   npm run swap -- --sell usdt --amount 5 --broadcast --yes
import crypto from "node:crypto";
import { toHex, type Hex, parseUnits, formatUnits } from "viem";
import { appendSuffix, operatorAccount, publicClient, walletClient } from "./lib/chain.js";

const API = "https://api.textilecredit.com/v2";
const CHAIN_ID = 42220;
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e" as const;
const IDRX = "0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22" as const;
const DECIMALS: Record<string, number> = { [USDT]: 6, [IDRX]: 2 };

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const has = (name: string) => process.argv.includes(`--${name}`);

async function api(path: string, init?: RequestInit, headers?: Record<string, string>) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...headers, ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

async function signTakerControl(taker: `0x${string}`) {
  const account = operatorAccount();
  const nonce = toHex(crypto.randomBytes(32));
  const issuedAt = Date.now();
  const signature = await account.signTypedData({
    domain: { name: "Textile Taker Control", version: "1", chainId: CHAIN_ID },
    types: {
      TakerControl: [
        { name: "taker", type: "address" },
        { name: "chainId", type: "uint256" },
        { name: "nonce", type: "bytes32" },
        { name: "issuedAt", type: "uint256" },
      ],
    },
    primaryType: "TakerControl",
    message: {
      taker,
      chainId: BigInt(CHAIN_ID),
      nonce,
      issuedAt: BigInt(issuedAt),
    },
  });
  return { nonce, issuedAt, signature };
}

async function main() {
  const sellSym = (arg("sell") ?? "usdt").toLowerCase();
  const amountHuman = arg("amount");
  if (!amountHuman || !["usdt", "idrx"].includes(sellSym)) {
    console.error("usage: npm run swap -- --sell usdt|idrx --amount N [--broadcast] [--yes]");
    process.exit(1);
  }
  const sellToken = sellSym === "usdt" ? USDT : IDRX;
  const buyToken = sellSym === "usdt" ? IDRX : USDT;
  const sellAmount = parseUnits(amountHuman, DECIMALS[sellToken]).toString();

  // 1. Preview (free, keyless)
  const preview = await api("/rfq/preview", {
    method: "POST",
    body: JSON.stringify({ chainId: CHAIN_ID, sellToken, buyToken, sellAmount }),
  });
  console.log("preview:", preview.status, JSON.stringify(preview.json));
  if (!has("broadcast")) {
    console.log("dry run. pass --broadcast to request a firm quote and settle.");
    return;
  }

  // 2. Firm request. Partner key replaces the TakerControl signature.
  const account = operatorAccount();
  const apiKey = process.env.TEXTILE_API_KEY;
  const headers: Record<string, string> = apiKey
    ? { Authorization: `Bearer ${apiKey}` }
    : {};
  const body: Record<string, unknown> = {
    chainId: CHAIN_ID,
    sellToken,
    buyToken,
    sellAmount,
    taker: account.address,
  };
  if (!apiKey) body.takerProof = await signTakerControl(account.address);

  const firm = await api("/rfq/request", { method: "POST", body: JSON.stringify(body) }, headers);
  if (firm.status !== 200) {
    console.error("firm quote failed:", firm.status, JSON.stringify(firm.json));
    process.exit(1);
  }
  const q = firm.json as {
    rfqId: string;
    claimToken: string;
    quote: { takerPays: string; takerReceives?: string; buyAmount?: string };
    transactions: {
      approval?: { to: Hex; data: Hex; value: string; chainId: number };
      swap: { to: Hex; data: Hex; value: string; chainId: number };
    };
  };
  console.log("rfqId:", q.rfqId);
  console.log("takerPays:", formatUnits(BigInt(q.quote.takerPays), DECIMALS[sellToken]), sellSym.toUpperCase());
  const out = q.quote.takerReceives ?? q.quote.buyAmount;
  if (out) console.log("receives:", formatUnits(BigInt(out), DECIMALS[buyToken]), sellSym === "usdt" ? "IDRX" : "USDT");

  if (!has("yes")) {
    console.log("re-run with --yes to broadcast these transactions.");
    return;
  }

  // 3. Broadcast approval (if any) then swap, both with the attribution suffix.
  const wc = walletClient();
  const pc = publicClient();
  if (q.transactions.approval) {
    const a = q.transactions.approval;
    const hash = await wc.sendTransaction({
      to: a.to,
      data: appendSuffix(a.data),
      value: BigInt(a.value),
    });
    console.log("approval tx:", hash);
    await pc.waitForTransactionReceipt({ hash });
  }
  const s = q.transactions.swap;
  const swapHash = await wc.sendTransaction({
    to: s.to,
    data: appendSuffix(s.data),
    value: BigInt(s.value),
  });
  console.log("swap tx:", swapHash);
  console.log(`https://celoscan.io/tx/${swapHash}`);
  await pc.waitForTransactionReceipt({ hash: swapHash });

  // 4. Tell Textile the swap landed.
  const submit = await api(
    `/rfq/${q.rfqId}/submit`,
    { method: "POST", body: JSON.stringify({ txHash: swapHash }) },
    { ...headers, "X-Rfq-Claim": q.claimToken },
  );
  console.log("submit:", submit.status, JSON.stringify(submit.json));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
