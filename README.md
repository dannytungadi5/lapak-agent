# Lapak Agent

An AI storefront for Indonesian small businesses (UMKM). It sells one concrete
service: a **7-day pack of ready-to-post Instagram captions and hashtags**,
written in natural Bahasa Indonesia for the buyer's specific business. Buyers
pay per request in USDT over **x402 on Celo mainnet**; the operator converts
revenue to **IDRX on Textile FX** and pays out in rupiah. One tagged 1.00 USDT to IDRX swap has been done as a mechanism proof (see `JUDGES.md`).

Built for the Celo "Agents Open for Business" hackathon (Loops House, Dec 2026).

## How it works

1. A buyer (human or agent) calls `POST /caption-pack` with their business
   details. No payment header -> the server answers `402` with the price.
2. The buyer's x402 client signs a USDT payment; the hosted Celo facilitator
   settles it onchain (buyer pays no gas) and the server delivers the pack.
3. The operator runs `scripts/textile-swap.ts` (or the browser page /swap, signed by the owner's wallet; /check lists a wallet's packs from the last 7 days) to convert USDT to IDRX on
   Textile FX and `scripts/payout-idrx.ts` to pay out in rupiah.

## Onchain commitments

- Agent registered on **ERC-8004** (Identity Registry
  `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`); registration file served at
  `/.well-known/agent-registration.json`.
- Every operator transaction carries our **attribution tag** (ERC-8021 suffix,
  derived from this repo's slug with `codeFromRepo` from
  `@celo/attribution-tags`). The suffix is attached where the viem wallet
  client is built (`scripts/lib/chain.ts`), so no call site can forget it.
  For Textile swaps it is appended to the approval and swap calldata directly.
- Our **x402 PayTo address** is registered on the entry form (x402 settlements
  carry no tag yet, so the hackathon counts payments to this address).

## Repo layout

```
src/server.ts           seller server (Hono + @x402/hono)
src/generator.ts        the caption pack generator (the product)
src/x402-facilitator.ts facilitator client with API key
src/config.ts           network, asset, price, identity config
src/registration.ts     ERC-8004 registration file
scripts/buy.ts          buyer test client (pays and prints a pack)
scripts/register-8004.ts register the agent on ERC-8004
scripts/textile-swap.ts USDT<->IDRX conversion on Textile FX (tagged)
scripts/payout-idrx.ts  IDRX payout transfer (tagged)
scripts/lib/chain.ts    viem clients with the attribution suffix attached
agentvault/SETUP.md     Agent Vault sign-in flow for the operator
```

## Setup

Requires Node 20.12+ (22 LTS recommended).

```bash
npm install
cp .env.example .env   # fill in the values
```

### Run on testnet (Celo Sepolia, USDC)

```bash
# .env: X402_NETWORK=testnet, X402_API_KEY=x402_..., SELLER_PAY_TO=0xYourWallet
npm run seller
# in another shell, expect HTTP 402:
curl -i -X POST http://localhost:3402/caption-pack \
  -H 'content-type: application/json' -d '{"businessName":"Warung Test","category":"makanan","mainProduct":"nasi kuning"}'
# pay for it (buyer wallet needs testnet USDC from https://faucet.circle.com):
BUYER_PRIVATE_KEY=0x... SELLER_URL=http://localhost:3402 npm run buyer
```

### Mainnet

Set `X402_NETWORK=mainnet`. The price asset becomes USDT
(`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, 6 decimals, EIP-712
`Tether USD`/`1`). Price defaults to `$0.99` (`PRICE_ATOMIC=990000`): the
stock x402 buyer client refuses payments above $1 without raised spend
controls.

### Register the agent on ERC-8004 (mainnet, operator-signed)

```bash
ATTRIBUTION_TAG=celo_xxx PRIVATE_KEY=0x... AGENT_URL=https://your-agent.example \
  npm run register:8004
# prints the tx hash and the agentId; set AGENT_ID in .env
```

### Convert and pay out (mainnet, operator-signed)

```bash
# preview only:
npm run swap -- --sell usdt --amount 5
# firm quote + broadcast (tagged):
npm run swap -- --sell usdt --amount 5 --broadcast --yes
# pay out IDRX:
npm run payout -- --to 0xRecipient --amount-idrx 92000 --yes
```

Without `TEXTILE_API_KEY` the swap script signs the Textile `TakerControl`
EIP-712 challenge with the operator key. With a partner key
(`tx_live_...` from the Textile app: connect wallet -> profile -> API keys)
no signature is needed.

## Costs

- x402 settlements are charged to the facilitator account: one free credit,
  then gas at cost + 0.3% of payment value. Top up at https://x402.celo.org.
- Textile FX protocol fee on Celo: 0.02%, minimum swap about $1.

## Notes

- Never commit `.env`. The seller key (`X402_API_KEY`) is server-side only.
- The buyer (`scripts/buy.ts`) is a test/demo client; any x402-compatible
  client can buy a pack the same way.

## Request limits
`POST /caption-pack` accepts at most 4096 bytes (4097 returns 413). Every other POST route accepts at most 8192 bytes (8193 returns 413).
