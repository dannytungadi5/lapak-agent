# Lapak Agent: 6-minute path for judges

Lapak Agent sells one finished job to Indonesian food businesses (UMKM): a 7-day Instagram caption and hashtag pack, for $0.99 USDT per pack, paid over x402 on Celo mainnet. No account, no subscription.

Live: https://lapak-agent.pages.dev
Code: https://github.com/dannytungadi5/lapak-agent
Attribution tags: `celo_2ce9366aa9ec` (Loops entry tag) and `celo_0dab2b354903` (derived from the repo slug). The second swap and its approval carry both.

## The path

| Min | Open | What you see |
|---|---|---|
| 0-1 | https://lapak-agent.pages.dev | The pitch, price, and a proof strip at the top showing what is done. |
| 1-2 | https://lapak-agent.pages.dev/order.html#demo | A full 7-day pack with copy buttons and .txt download. No login. It is labelled SAMPLE: a hand-written example of the format, not model output and not a customer. |
| 2-3 | https://lapak-agent.pages.dev/evidence.html | Every claim, with status and transaction links. |
| 3-4 | https://lapak-agent.pages.dev/order.html | The brief form and the exact x402 request: `POST /caption-pack`, answered with HTTP 402 until a valid payment is attached. |
| 4-5 | `curl -i -X POST https://lapak-agent.pages.dev/caption-pack -H 'content-type: application/json' -d '{"businessName":"Test","category":"makanan","mainProduct":"bakso"}'` | The unpaid response. HTTP 402 with payment terms: Celo mainnet (eip155:42220), USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, 990000 base units (= $0.99), payTo `0x11E8bC82fbB03936Ef7Fc610158d931626a4A1a5`. Settlement was tested with two owner-made purchases (see below). |
| 5-6 | Evidence page, transaction rows | The ERC-8004 registration row links to its Celoscan transaction. Purchase, funding and swap transactions link to Celoscan. |

## What is real today

- Public code, a deployed seller endpoint, and a published registration file at `/.well-known/agent-registration.json`.
- ERC-8004 registration is done: agent ID 10286 on Celo mainnet, tx 0x0fed8e4a642f52d9940f597b9197cb1aaa11f3209c0d0ba960f8c671cb1b0456 (https://celoscan.io/tx/0x0fed8e4a642f52d9940f597b9197cb1aaa11f3209c0d0ba960f8c671cb1b0456).
- A caption generator with a quality gate (7 days, length limits, banned claims, facts only from the brief, duplicate check) and a template fallback; packs are mixed, part model and part template. Each response states which engine produced it.
- An order link that reopens the pack with no login. The pack travels in the URL fragment. After a paid request the server also keeps, for 7 days, the pack with the payer address and payment nonce under an unguessable token, plus a per-payer index of tokens, so the buyer can reopen it or list purchases on /check (wallet signature, no transaction). A /check request also leaves a 15-minute nonce marker to block replay. Nothing else is stored.
- Tested on 8 sample food businesses (internal test, not customers).

## Tagged onchain activity (mechanism proof only)

All of it was made by the project owner. There are no independent customers, no revenue, and no traction claim.

- Purchase 1: tx 0x2bf3f22e709de47a57fe0a008c0d3daf66eb00f543522a36cfa39ae75a9bf4f4 (0.99 USDT, payer 0x44456bfeEd7Cb0766d87f23312B4a011cbe0bBE3). The payer was funded with 1.00 USDT in tx 0xe708680a58b1c0a728336f1f63fa070ce5a519dbdfbd19a86192a86509f6cc9d by a wallet of the project owner.
- Purchase 2 (test): tx 0xf7e86565d50a2e405df166a9ef74223a632fefc09741770a117b2859dcaa1c4e. Test purchase from a new wallet owned by the project owner, funded by the seller wallet (funding tx 0x9a879176061dcc9919142e88babd30c6449f107fd235b0bc44f9f51434e75678), not a customer.
- Swaps: two tagged 1.00 USDT to IDRX swaps on Textile FX (Celo) from the seller wallet, IDRX received in the same wallet each time. Swap 1 tx 0x757912d00b88bc54a1bef63e5e68776e4a1ed0ae6050c2b0e023e196c2fa9088 (approval 0xb43b5770a1a3e9467e32fa27d37f0ac56bfc651923e82a27f231fb989c031562) carries `celo_0dab2b354903`. Swap 2 tx 0x86474cce4de9cd30df7413a31d1db93c95a3aa4867900b457a1144165d3e3717 (approval 0x7b650f85c5d0b82fd2520699d5ecdb9449168a600b0eefa8036a1df71b9e636d) carries both `celo_2ce9366aa9ec` and `celo_0dab2b354903`. Mechanism proof from the seller wallet balance, not revenue. The swap page is at `/swap` (operator tool).

## Honest limits

- Every sample pack is "mixed": some days come from the model, the rest from the template fallback. Template text is generic and repeats across businesses.
- Not built or not tested: rate limiting, decoding the swap calldata in the page, CORS is open (`*`), and the brief goes into the model prompt without strong delimiters (the quality gate filters output only).
- Paying inside the browser works through `/pay` (connect a wallet on Celo, the page checks the 402 terms against fixed values, you sign one USDT authorization, the facilitator pays gas). It needs a wallet that holds USDT on Celo; there is no card or QRIS option. Any x402 client can also buy directly.
- Track 2 (Agent Vault / Self) is not integrated and is not claimed.
- The three other menu services (photo descriptions, reply helper, promo kit) are marked coming soon and do not exist yet.
- The sample pack on the demo page is hand-written, so it shows the format, not the model's quality.
