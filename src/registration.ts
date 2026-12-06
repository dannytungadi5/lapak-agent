import type { ResolvedConfig } from "./config.js";

// ERC-8004 registration file, served from the agent's own URL and passed as
// agentURI when registering on the Identity Registry.
// Identity Registry (Celo mainnet): 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432
export function registrationFile(config: ResolvedConfig) {
  return {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: config.agent.name,
    description: config.agent.description,
    image: config.agent.image || undefined,
    services: [
      { name: "web", endpoint: config.agent.url },
      { name: "x402", endpoint: `${config.agent.url}/caption-pack` },
    ],
    x402Support: true,
    active: true,
    registrations: [
      {
        agentId: config.agent.id,
        agentRegistry: `${config.network}:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`,
      },
    ],
  };
}
