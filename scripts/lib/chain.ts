// Shared viem clients for the operator scripts.
// The attribution suffix is attached where the client is built, not per call,
// so no sendTransaction/writeContract path can forget it.
import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { withAttribution, toDataSuffix } from "@celo/attribution-tags";

export const RPC_URL = process.env.CELO_RPC_URL ?? "https://forno.celo.org";
export const TAG = process.env.ATTRIBUTION_TAG ?? "";

export function getSuffix(): Hex | undefined {
  if (!TAG) return undefined;
  return toDataSuffix(TAG) as Hex;
}

export function operatorAccount() {
  const key = process.env.PRIVATE_KEY;
  if (!key) throw new Error("PRIVATE_KEY is required for onchain scripts");
  return privateKeyToAccount(key as Hex);
}

export function publicClient() {
  return createPublicClient({ chain: celo, transport: http(RPC_URL) });
}

export function walletClient() {
  const account = operatorAccount();
  const base = createWalletClient({
    account,
    chain: celo,
    transport: http(RPC_URL),
  });
  // withAttribution appends the ERC-8021 suffix on every write.
  return TAG ? base.extend(withAttribution(TAG)) : base;
}

// Append the suffix to raw calldata (for Textile swap txs, which give us `data`).
export function appendSuffix(data: Hex): Hex {
  const suffix = getSuffix();
  if (!suffix) return data;
  return (data + suffix.slice(2)) as Hex;
}
