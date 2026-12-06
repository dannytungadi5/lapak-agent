# Lapak Agent: 6-minute path for judges

Lapak Agent sells one finished job to Indonesian food businesses (UMKM): a 7-day Instagram caption and hashtag pack, for $0.99 USDT per pack, paid over x402 on Celo mainnet. No account, no subscription.

Live: https://lapak-agent.pages.dev
Code: https://github.com/dannytungadi5/lapak-agent
Attribution tag: `celo_0dab2b354903` (derived from the repo slug)

## The path

| Min | Open | What you see |
|---|---|---|
| 0-1 | https://lapak-agent.pages.dev | The pitch, price, and a proof strip at the top showing what is done and what is pending. |
| 1-2 | https://lapak-agent.pages.dev/order.html#demo | A full 7-day pack with copy buttons and .txt download. No login. It is labelled SAMPLE: a hand-written example of the format, not model output and not a customer. |
| 2-3 | https://lapak-agent.pages.dev/evidence.html | Every claim, with status. Pending items say pending. |
| 3-4 | https://lapak-agent.pages.dev/order.html | The brief form and the exact x402 request: `POST /caption-pack`, answered with HTTP 402 until a valid payment is attached. |
| 4-5 | `curl -i -X POST https://lapak-agent.pages.dev/caption-pack -H 'content-type: application/json' -d '{"businessName":"Test","category":"makanan","mainProduct":"bakso"}'` | The unpaid response. HTTP 402 with payment terms: Celo mainnet (eip155:42220), USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, 990000 base units (= $0.99), payTo `0x11E8bC82fbB03936Ef7Fc610158d931626a4A1a5`. Settlement needs the facilitator key (see limits). |
| 5-6 | Evidence page, transaction rows | Explorer links for the first purchase, ERC-8004 registration and USDT to IDRX swap appear there only after the transactions exist. |

## What is real today

- Public code, a deployed seller endpoint, and a published registration file at `/.well-known/agent-registration.json`.
- A caption generator with a quality gate (7 days, length limits, banned claims, facts only from the brief, duplicate check) and a template fallback. Each response states which engine produced it.
- An order link that reopens the pack with no login. The pack travels in the URL fragment; nothing is stored on a server.
- Tested on 5 sample food businesses (internal test, not customers).

## Honest limits

- Payment settlement is not enabled until the Celo x402 facilitator API key is set, so a paid request cannot complete yet.
- No real purchase yet. No transaction hash is claimed anywhere on the site.
- ERC-8004 registration is not done yet.
- The USDT to IDRX conversion is not done yet. The x402 facilitator does not settle IDRX, so the plan is a manual swap after the first sale.
- Paying inside the browser with a wallet is not built. Buying today needs an x402 client holding USDT on Celo.
- Track 2 (Agent Vault / Self) is not integrated and is not claimed.
- The three other menu services (photo descriptions, reply helper, promo kit) are marked coming soon and do not exist yet.
- The sample pack is hand-written, so it shows the format, not the model's quality.
