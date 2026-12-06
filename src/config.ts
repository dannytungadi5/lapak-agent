import { getAddress } from "viem";

export type NetworkName = "testnet" | "mainnet";
export type Caip2Network = `${string}:${string}`;
export type RuntimeEnv = Record<string, string | undefined>;

export interface ResolvedConfig {
  networkName: NetworkName;
  network: Caip2Network;
  chainId: number;
  asset: { address: `0x${string}`; name: string; version: string; symbol: string };
  priceAtomic: string;
  sellerPayTo?: `0x${string}`;
  port: number;
  agent: {
    name: string;
    description: string;
    url: string;
    image: string;
    id: number;
  };
  attributionTag: string;
  x402ApiKey?: string;
}

export function resolveConfig(env: RuntimeEnv): ResolvedConfig {
  const networkName = (env.X402_NETWORK ?? "testnet") as NetworkName;
  const mainnet = networkName === "mainnet";
  return {
    networkName,
    network: mainnet ? "eip155:42220" : "eip155:11142220",
    chainId: mainnet ? 42220 : 11142220,
    // Explicit asset, per the x402 Celo integration guide: never a bare "$" price.
    asset: mainnet
      ? {
          address: getAddress("0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e"),
          name: "Tether USD",
          version: "1",
          symbol: "USDT",
        }
      : {
          address: getAddress("0x01C5C0122039549AD1493B8220cABEdD739BC44E"),
          name: "USDC",
          version: "2",
          symbol: "USDC",
        },
    priceAtomic: env.PRICE_ATOMIC ?? "990000", // $0.99, 6 decimals
    sellerPayTo: env.SELLER_PAY_TO
      ? getAddress(env.SELLER_PAY_TO)
      : undefined,
    port: Number(env.PORT ?? 3402),
    agent: {
      name: env.AGENT_NAME ?? "Lapak Agent",
      description:
        env.AGENT_DESCRIPTION ??
        "AI storefront selling 7-day Instagram caption packs for Indonesian small businesses",
      url: env.AGENT_URL ?? "http://localhost:3402",
      image: env.AGENT_IMAGE ?? "",
      id: env.AGENT_ID ? Number(env.AGENT_ID) : 0,
    },
    attributionTag: env.ATTRIBUTION_TAG ?? "",
    x402ApiKey: env.X402_API_KEY,
  };
}
