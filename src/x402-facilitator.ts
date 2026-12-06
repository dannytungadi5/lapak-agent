import { HTTPFacilitatorClient } from "@x402/core/server";
import type { ResolvedConfig } from "./config.js";

// The metering key goes only to the facilitator, as X-API-Key, and only on
// requests this client makes. Never expose it to buyers or the browser.
export function makeFacilitator(config: ResolvedConfig) {
  const url =
    config.networkName === "mainnet"
      ? "https://api.x402.celo.org"
      : "https://api.x402.sepolia.celo.org";
  return new HTTPFacilitatorClient({
    url,
    createAuthHeaders: async () => {
      const key = config.x402ApiKey;
      if (!key) return { verify: {}, settle: {}, supported: {} };
      const h = { "X-API-Key": key };
      return { verify: h, settle: h, supported: h };
    },
  });
}
