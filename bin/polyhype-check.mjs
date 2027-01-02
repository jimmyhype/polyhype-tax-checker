#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { auditLocalCsv, estimateKoinlyTier, rollupFundingDualColumn } from "../src/analyzer.mjs";

const CLI_VERSION = "0.5.1";
const HOSTED_APP_URL = "https://polyhype-ledger.hype-support.workers.dev";
const CALCULATOR_URL = `${HOSTED_APP_URL}/koinly-tier-calculator/`;
const IMPORT_GUIDE_URL = `${HOSTED_APP_URL}/import-to-koinly-coinledger-awaken/`;

function printHelp() {
  console.log(`
PolyHype Tax Checker v${CLI_VERSION} (MIT - Hype Support)
Free local 2026 Polymarket & Hyperliquid CSV audit + Koinly tier savings calculator.

Usage:
  npx polyhype-tax-checker --file <export.csv> [--granularity daily|monthly] [--json]
  npx polyhype-tax-checker --wallet <0x...> [--year 2026] [--granularity daily|monthly] [--json]
  node bin/polyhype-check.mjs --file <export.csv> [--granularity daily|monthly] [--json]

Options:
  --file <path>          Analyze a local Polymarket or Hyperliquid CSV (100% offline)
  --wallet <0x...>       Query public Hyperliquid hourly funding count (read-only API)
  --year <YYYY>          Tax year for --wallet mode (default: 2026)
  --granularity <mode>   daily (default) or monthly dual-column rollup
  --json                 Emit strict JSON only to stdout (agent/CI/jq friendly)
  --version              Print CLI version
  --help                 Show this help message
`);
}

function getArg(flag, fallback = null) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return fallback;
  return process.argv[idx + 1];
}

async function fetchHyperliquidFunding(wallet, year) {
  const startTime = Date.UTC(year, 0, 1, 0, 0, 0);
  const endTime = Date.UTC(year, 11, 31, 23, 59, 59, 999);
  const all = [];
  let cursor = startTime;

  for (let page = 0; page < 20; page++) {
    const res = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "userFunding", user: wallet, startTime: cursor, endTime }),
    });
    if (!res.ok) throw new Error(`Hyperliquid API HTTP ${res.status}`);
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    for (const item of batch) {
      all.push({
        time: item.time,
        coin: item.delta?.coin || "PERP",
        usdc: Number(item.delta?.usdc || 0),
      });
    }
    if (batch.length < 500) break;
    const lastTs = batch[batch.length - 1].time;
    if (!lastTs || lastTs <= cursor) break;
    cursor = lastTs + 1;
  }
  return all;
}

async function main() {
  if (process.argv.includes("--version")) {
    console.log(CLI_VERSION);
    process.exit(0);
  }
  if (process.argv.includes("--help") || process.argv.length <= 2) {
    printHelp();
    process.exit(0);
  }

  const jsonOnly = process.argv.includes("--json");
  const granularity = getArg("--granularity", "daily") === "monthly" ? "monthly" : "daily";
  const filePath = getArg("--file");
  const wallet = getArg("--wallet");
  const parsedYear = Number(getArg("--year", "2026"));
  const year = Number.isInteger(parsedYear) && parsedYear >= 2024 && parsedYear <= 2027 ? parsedYear : 2026;

  if (filePath) {
    const resolved = path.resolve(filePath);
    const text = fs.readFileSync(resolved, "utf8");
    const report = auditLocalCsv(text, granularity);
    console.log(JSON.stringify(report, null, 2));
  } else if (wallet) {
    if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
      console.error("Invalid EVM wallet address.");
      process.exit(1);
    }
    const entries = await fetchHyperliquidFunding(wallet, year);
    const rollup = rollupFundingDualColumn(entries, granularity);
    const rawTier = estimateKoinlyTier(rollup.rawCount);
    const rolledTier = estimateKoinlyTier(rollup.emittedRows);
    const report = {
      wallet,
      year,
      rawHourlyFundingRows: rollup.rawCount,
      dualColumnEmittedRows: rollup.emittedRows,
      grossFundingReceivedUsdc: rollup.totalGrossReceived,
      grossFundingPaidUsdc: rollup.totalGrossPaid,
      koinlyRawTier: rawTier,
      koinlyRolledTier: rolledTier,
      estimatedSavingsUsd: Math.max(0, rawTier.priceUsd - rolledTier.priceUsd),
    };
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHelp();
    process.exit(1);
  }

  if (!jsonOnly) {
    console.log(`\nNeed the full Koinly + CoinTracker + Awaken Tax + Raw Hourly Audit ZIP bundle?`);
    console.log(`-> Hosted preview (no signup, Card/Apple Pay or zero-approval USDC): ${HOSTED_APP_URL}`);
    console.log(`-> Zero-wallet Koinly tier calculator: ${CALCULATOR_URL}`);
    console.log(`-> 2026 CSV import checklist: ${IMPORT_GUIDE_URL}`);
    console.log(`Notice: Objective format diagnostics only — not licensed tax or legal advice.`);
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
