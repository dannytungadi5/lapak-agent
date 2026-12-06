// Pay out IDRX to an external recipient (plain ERC-20 transfer, tagged).
// Usage: npm run payout -- --to 0xRecipient --amount-idrx 18500 [--yes]
import { parseAbiItem, parseUnits } from "viem";
import { operatorAccount, publicClient, walletClient } from "./lib/chain.js";

const IDRX = "0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22" as const;
const TRANSFER = parseAbiItem("function transfer(address to, uint256 amount) returns (bool)");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const to = arg("to");
  const amount = arg("amount-idrx");
  if (!to || !amount) {
    console.error("usage: npm run payout -- --to 0x... --amount-idrx N [--yes]");
    process.exit(1);
  }
  const units = parseUnits(amount, 2); // IDRX has 2 decimals
  console.log(`sending ${amount} IDRX from ${operatorAccount().address} to ${to}`);
  if (!process.argv.includes("--yes")) {
    console.log("dry run. pass --yes to send.");
    return;
  }
  const wc = walletClient();
  const hash = await wc.writeContract({
    address: IDRX,
    abi: [TRANSFER],
    functionName: "transfer",
    args: [to as `0x${string}`, units],
  });
  console.log("tx:", hash);
  console.log(`https://celoscan.io/tx/${hash}`);
  await publicClient().waitForTransactionReceipt({ hash });
  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
