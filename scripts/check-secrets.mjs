// Fails if a staged file looks like it contains a CoinGecko key or an env file.
// Run by the git pre-commit hook (.githooks/pre-commit) and by `npm run check:secrets`.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const staged = execSync("git diff --cached --name-only --diff-filter=ACM", { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);

const bad = [];
for (const f of staged) {
  const name = f.split("/").pop();
  if (/^\.env/.test(name) && name !== ".env.example") bad.push(`${f}: env file`);
  let text = "";
  try {
    text = readFileSync(f, "utf8");
  } catch {
    continue;
  }
  if (/CG-[A-Za-z0-9]{20,}/.test(text)) bad.push(`${f}: looks like a CoinGecko API key`);
  if (/COINGECKO_API_KEY\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/.test(text) && name !== ".env.example") bad.push(`${f}: COINGECKO_API_KEY has a value`);
}

if (bad.length) {
  console.error("Commit blocked, possible secret:\n  " + bad.join("\n  "));
  process.exit(1);
}
