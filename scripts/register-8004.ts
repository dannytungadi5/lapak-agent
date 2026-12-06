// Register Lapak Agent on the ERC-8004 Identity Registry (Celo mainnet).
// The registration carries the attribution tag via the wallet client suffix.
// Usage: AGENT_URL=https://your-agent.example ATTRIBUTION_TAG=celo_xxx \
//        PRIVATE_KEY=0x... npm run register:8004 -- [agentURI]
import { parseAbiItem } from "viem";
import { publicClient, walletClient, operatorAccount } from "./lib/chain.js";
import { resolveConfig } from "../src/config.js";

const { agent } = resolveConfig(process.env as Record<string, string | undefined>);

const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" as const;
const REGISTER_ABI = parseAbiItem("function register(string agentURI) returns (uint256)");

async function main() {
  const agentURI = process.argv[2] ?? `${agent.url}/.well-known/agent-registration.json`;
  const account = operatorAccount();
  console.log("registering agent:", agentURI);
  console.log("from:", account.address);

  const wc = walletClient();
  const hash = await wc.writeContract({
    address: IDENTITY_REGISTRY,
    abi: [REGISTER_ABI],
    functionName: "register",
    args: [agentURI],
  });
  console.log("tx:", hash);
  console.log(`https://celoscan.io/tx/${hash}`);

  const receipt = await publicClient().waitForTransactionReceipt({ hash });
  // The registry emits Transfer(address,address,uint256) (ERC-721) with agentId as tokenId.
  const transferTopic = receipt.logs.find(
    (l) => l.address.toLowerCase() === IDENTITY_REGISTRY.toLowerCase() && l.topics.length === 4,
  );
  if (transferTopic) {
    const agentId = BigInt(transferTopic.topics[3]!).toString();
    console.log("agentId:", agentId);
    console.log(`Set AGENT_ID=${agentId} in .env`);
  } else {
    console.log("receipt logs:", JSON.stringify(receipt.logs, null, 2));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
