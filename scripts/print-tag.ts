// Print the attribution tag derived from this repo's GitHub slug.
// The hackathon credits the code the platform derives from owner/repo, so the
// repo slug and this code must match exactly.
// Usage: npm run tag -- owner/repo
import { codeFromRepo, toDataSuffix, fromDataSuffix } from "@celo/attribution-tags";

const slug = process.argv[2];
if (!slug || !slug.includes("/")) {
  console.error("usage: npm run tag -- owner/repo");
  process.exit(1);
}
const code = codeFromRepo(slug);
console.log("repo:", slug);
console.log("tag: ", code);
console.log("suffix:", toDataSuffix(code));
console.log("verify:", JSON.stringify(fromDataSuffix(toDataSuffix(code))));
console.log(`Set ATTRIBUTION_TAG=${code} in .env`);
