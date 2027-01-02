import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { auditLocalCsv, estimateKoinlyTier, rollupFundingDualColumn } from "../src/analyzer.mjs";

test("rollupFundingDualColumn never nets received vs paid funding", () => {
  const entries = [
    { time: Date.UTC(2026, 0, 5, 1), coin: "BTC", usdc: 12.5 },
    { time: Date.UTC(2026, 0, 5, 2), coin: "BTC", usdc: -7.25 },
    { time: Date.UTC(2026, 0, 5, 3), coin: "BTC", usdc: 3.0 },
  ];
  const res = rollupFundingDualColumn(entries, "daily");
  assert.equal(res.rawCount, 3);
  assert.equal(res.emittedRows, 2); // Separate received + paid rows
  assert.equal(res.totalGrossReceived, 15.5);
  assert.equal(res.totalGrossPaid, 7.25);
});

test("auditLocalCsv detects Hyperliquid funding bloat and Koinly savings", () => {
  const lines = ["time,coin,usdc"];
  for (let i = 0; i < 1500; i++) {
    const ts = Date.UTC(2026, 0, 1) + i * 3600 * 1000;
    lines.push(`${ts},ETH,${i % 2 === 0 ? "1.25" : "-0.80"}`);
  }
  const report = auditLocalCsv(lines.join("\n"), "monthly");
  assert.equal(report.detectedFormat, "hyperliquid-funding");
  assert.equal(report.totalRows, 1500);
  assert.equal(report.koinlyRawTier.name, "Trader");
  assert.equal(report.koinlyRolledTier.name, "Newbie");
  assert.equal(report.estimatedSavingsUsd, 150);
});

test("auditLocalCsv flags Polymarket SPLIT, MERGE, and $0 expirations", () => {
  const csv = [
    "date,market,action,usdc_size",
    "2026-03-01,Election Market,SPLIT,100",
    "2026-03-10,Election Market,REDEEM,0",
    "2026-03-12,Sports Market,MERGE,50",
  ].join("\n");
  const report = auditLocalCsv(csv);
  assert.equal(report.detectedFormat, "polymarket");
  assert.equal(report.splits, 1);
  assert.equal(report.merges, 1);
  assert.equal(report.zeroExpirations, 1);
  assert.ok(report.issues.length >= 2);
});

test("estimateKoinlyTier maps thresholds cleanly", () => {
  assert.equal(estimateKoinlyTier(80).priceUsd, 49);
  assert.equal(estimateKoinlyTier(950).priceUsd, 99);
  assert.equal(estimateKoinlyTier(2500).priceUsd, 199);
  assert.equal(estimateKoinlyTier(8760).priceUsd, 279);
});

test("Polymarket >=1000-row warning omits stale ConditionalTokens RPC wording", () => {
  const rows = ["date,market,action,usdc_size"];
  for (let i = 0; i < 1001; i++) {
    rows.push(`2026-04-01,Market ${i},BUY,5`);
  }
  const report = auditLocalCsv(rows.join("\n"));
  const joined = report.issues.join(" ");
  assert.match(joined, /Polymarket Data API v2/);
  assert.doesNotMatch(joined, /ConditionalTokens/);
});

test("CLI --version and --json emit clean machine-readable output", () => {
  const binPath = path.resolve("bin/polyhype-check.mjs");
  const ver = execFileSync(process.execPath, [binPath, "--version"], { encoding: "utf8" }).trim();
  assert.equal(ver, "0.5.0");

  const tmpFile = path.join(os.tmpdir(), `polyhype-cli-test-${Date.now()}.csv`);
  fs.writeFileSync(tmpFile, "date,market,action,usdc_size\n2026-05-01,Test Market,REDEEM,0\n", "utf8");
  try {
    const out = execFileSync(process.execPath, [binPath, "--file", tmpFile, "--json"], { encoding: "utf8" });
    const parsed = JSON.parse(out);
    assert.equal(parsed.detectedFormat, "polymarket");
    assert.equal(parsed.zeroExpirations, 1);
  } finally {
    fs.unlinkSync(tmpFile);
  }
});
