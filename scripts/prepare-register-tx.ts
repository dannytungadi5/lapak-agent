// Builds the ERC-8004 register() transaction WITHOUT any private key, so the owner
// can sign it in their own wallet. Prints to, data (with the ERC-8021 attribution
// suffix), and simulates it from the owner address on Celo mainnet.
// Usage: OWNER=0x... ATTRIBUTION_TAG=celo_xxx npx tsx scripts/prepare-register-tx.ts [agentURI]
import { encodeFunctionData, parseAbiItem, type Hex } from "viem";
import { publicClient, appendSuffix } from "./lib/chain.js";

const REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" as const;
const owner = process.env.OWNER as Hex | undefined;
if (!owner) throw new Error("OWNER (public address) is required");
const agentURI = process.argv[2] ?? "https://lapak-agent.pages.dev/.well-known/agent-registration.json";

const data = appendSuffix(
  encodeFunctionData({ abi: [parseAbiItem("function register(string agentURI) returns (uint256)")], functionName: "register", args: [agentURI] }),
);
const pc = publicClient();
const gas = await pc.estimateGas({ account: owner, to: REGISTRY, data });
const sim = await pc.call({ account: owner, to: REGISTRY, data });
const gasPrice = await pc.getGasPrice();
console.log(JSON.stringify({ chainId: 42220, from: owner, to: REGISTRY, value: "0", agentURI, gasEstimate: gas.toString(), estCostCELO: Number(gas * gasPrice) / 1e18, simulationReturn: sim.data, data }, null, 2));
