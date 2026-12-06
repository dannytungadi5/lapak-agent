// Buyer test client: pays for a caption pack over x402 and prints it.
// Needs BUYER_PRIVATE_KEY (a wallet holding USDC on Sepolia or USDT on mainnet)
// and SELLER_URL. The buyer pays no gas; the facilitator settles.
import { x402Client, wrapFetchWithPayment } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
import { resolveConfig } from "../src/config.js";

const config = resolveConfig(process.env as Record<string, string | undefined>);
const { network: NETWORK, networkName: NETWORK_NAME, asset: ASSET } = config;

const key = process.env.BUYER_PRIVATE_KEY;
if (!key) {
  console.error("BUYER_PRIVATE_KEY is required");
  process.exit(1);
}
const sellerUrl = process.env.SELLER_URL ?? "http://localhost:3402";

const account = privateKeyToAccount(key as `0x${string}`);

const client = new x402Client();
client.setSpendControls({
  allowedAssets: [
    { network: NETWORK, asset: ASSET.address as `0x${string}`, maxAmountPerPayment: "5000000" }, // $5 atomic cap
  ],
  maxAmountPerPayment: "$5",
});
client.register(
  "eip155:*",
  new ExactEvmScheme(account, {
    rpcUrl:
      NETWORK_NAME === "mainnet"
        ? "https://forno.celo.org"
        : "https://forno.celo-sepolia.celo-dev.org",
  }),
);
const payFetch = wrapFetchWithPayment(fetch, client);

const order = {
  businessName: process.env.BUYER_BUSINESS ?? "Dapoer Contoh",
  category: "makanan",
  mainProduct: "ayam geprek",
  city: "Surabaya",
  tone: "ramah",
};

const res = await payFetch(`${sellerUrl}/caption-pack`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(order),
});

console.log("status:", res.status);
const paymentResponse = res.headers.get("payment-response");
if (paymentResponse) {
  console.log(
    "settlement:",
    JSON.stringify(JSON.parse(Buffer.from(paymentResponse, "base64").toString()), null, 2),
  );
}
const pack = await res.json();
console.log(JSON.stringify(pack, null, 2));
