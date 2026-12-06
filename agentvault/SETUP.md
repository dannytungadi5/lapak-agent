# Agent Vault sign-in flow (Track: Agent Vault - Online & Onchain Checkouts)

Lapak Agent's operator never types a password or card by hand. Site sign-ins the
agent needs run through Agent Vault (agentvault.io): the agent requests a login,
Agent Vault fills the credential, the agent never sees it.

## What we use it for in this project

1. The operator's own service accounts the agent touches while working
   (e.g. the storefront hosting dashboard used to deploy the seller server).
2. Demonstrates the track's flow end to end: agent -> Agent Vault -> signed-in
   website -> paid action settled onchain via x402 (the caption-pack sale).

## Setup (operator steps)

1. Create an account at https://agentvault.io with the operator email.
2. Add the login for the target website to the vault (site URL + credentials).
3. Connect the agent environment to Agent Vault (MCP connector or API token,
   per the dashboard's current instructions).
4. Set the spending rule for the vault connection (per-transaction cap), so any
   paid action the agent takes stays bounded.

## What to capture for the entry

- Screenshot or short clip of the vault approval screen while the agent signs in.
- The x402 settlement tx hash of the related paid call (from `payment-response`).
- One paragraph in the submission describing the flow.

## Rules we follow

- Credentials live only in the vault; they never appear in chat, logs, or this repo.
- Every paid action is bounded by the vault spending rule.
