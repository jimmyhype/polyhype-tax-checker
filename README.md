# PolyHype Tax Checker v0.5.0 (2026 Polymarket & Hyperliquid Tax Diagnostics)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Listed in Awesome Hyperliquid](https://awesome.re/mentioned-badge.svg)](https://github.com/Celebit-Labs/awesome-hyperliquid)
[![npm version](https://img.shields.io/npm/v/polyhype-tax-checker.svg)](https://www.npmjs.com/package/polyhype-tax-checker)

Free, zero-dependency Node.js CLI & library for **2026 crypto tax readiness** (first active reporting year for IRS Form 1099-DA, OECD CARF, and EU DAC8) on **Polymarket** and **Hyperliquid**. Runs 100% offline for local `--file` CSV audits (zero data leaves your machine); optional read-only `--wallet` mode queries Hyperliquid's public `info` API. Listed in [Awesome Hyperliquid](https://github.com/Celebit-Labs/awesome-hyperliquid) and companion web app listed in [Awesome Polymarket](https://github.com/arnaudknobloch/awesome-polymarket).

Built by **Hype Support** (`jimmywosupport@proton.me`).

---

## Why This Exists

Neither **Polymarket** nor **Hyperliquid** issues a Form 1099-DA or 1099-B, creating two costly 2026 tax-prep traps:

1. **Hyperliquid Hourly Funding Row Bloat**: Perpetual positions accrue funding **every hour** (up to **8,760 rows/year per position**). Importing raw hourly rows pushes Koinly / CoinTracker from `$49/yr` up to `$199–$499+/yr`.
   - **Audit-Safe Fix**: Group by UTC day or month into **two separate gross columns** (`Gross Funding Received` and `Gross Funding Paid` — **never netting** income against expenses), while preserving the un-aggregated raw hourly CSV for CPA/IRS auditability.
2. **Polymarket `$0` Expirations & 1,000-Row UI Truncation**: Generic tax tools frequently misclassify `SPLIT` / `MERGE` / `REDEEM` events and miss `$0` resolved losing positions, causing traders to overpay tax.

---

## Quick Start (Zero Dependencies, Node 18+)

### Run directly with `npx`
```bash
# 1. Audit a local Polymarket or Hyperliquid CSV offline (zero data leaves your machine)
npx polyhype-tax-checker --file ./my-export.csv --granularity daily

# 2. Check a public Hyperliquid wallet's 2026 hourly funding bloat (read-only public Hyperliquid API call)
npx polyhype-tax-checker --wallet 0xYOUR_PUBLIC_ADDRESS --year 2026 --granularity monthly

# 3. Strict JSON-only output for agents, jq, and CI scripts
npx polyhype-tax-checker --file ./my-export.csv --json | jq '.issues'
```

### Or run from source
```bash
git clone https://github.com/jimmyhype/polyhype-tax-checker.git
cd polyhype-tax-checker

node bin/polyhype-check.mjs --file ./my-export.csv --granularity daily
node bin/polyhype-check.mjs --wallet 0xYOUR_PUBLIC_ADDRESS --year 2026 --granularity monthly
npm test
```

---

## 2026 Tax Guides & Calculator (Free, No Signup)

- **[2026 Koinly Tier Savings Calculator (Zero-Fetch, No Wallet)](https://polyhype-ledger.hype-support.workers.dev/koinly-tier-calculator/)** — Slide open Hyperliquid perp positions, active months & trade counts to compare Raw Hourly API vs un-netted UTC Daily (≤730/yr) and Monthly (≤24/yr) tiers locally.
- **[Hyperliquid Hourly Funding Koinly CSV Guide (2026)](https://polyhype-ledger.hype-support.workers.dev/hyperliquid-funding-koinly-csv/)** — Cut Koinly/CoinTracker tiers by `$150–$300/yr` with un-netted dual-column daily or monthly rollups plus the raw hourly CPA audit CSV.
- **[Polymarket `$0` Expired Losing Shares & SPLIT/MERGE CSV Guide (2026)](https://polyhype-ledger.hype-support.workers.dev/polymarket-expired-shares-tax-loss/)** — Capture unredeemed `REDEEMABLE_LOST` tax losses and prevent 1,000-row UI truncation.
- **[2026 CSV Import Checklist — Koinly, CoinLedger, CoinTracker & Awaken Tax](https://polyhype-ledger.hype-support.workers.dev/import-to-koinly-coinledger-awaken/)** — Exact ZIP filename mapping, pause raw hourly API sync to prevent double-counting, CAD/EUR/GBP FX checks, and offline raw hourly CPA archive.
- **[2026 IRS Form 1099-DA, OECD CARF & EU DAC8 Guide](https://polyhype-ledger.hype-support.workers.dev/2026-irs-1099-da-hyperliquid-polymarket/)** — Self-reconcile wallet-by-wallet cost basis, gross funding, and prediction-market dispositions when no broker issues Form 1099-DA.

---

## Want the Full Multi-Format Tax ZIP (Koinly + CoinTracker + Awaken + Raw Audit CSV)?

Use our hosted **PolyHypeLedger** web app — **no signup, zero server storage of your trade history**, with **interactive Daily vs Monthly rollup comparison**, a **4-tab live CSV header preview** (Standard Overview, Koinly Universal, CoinTracker, Awaken Tax), and **Dual-Rail Checkout**: **Card / Apple Pay** (via Creem) or **1-click zero-approval USDC** (`transfer` only, anti-drainer safe) + **EIP-681 QR codes** on Polygon (~$0.01–$0.05 POL), Arbitrum (~$0.01–$0.05 ETH), and Base (<$0.02 ETH):

- **Live Wallet Preview**: https://polyhype-ledger.hype-support.workers.dev/
- **Zero-Wallet Koinly Tier Calculator**: https://polyhype-ledger.hype-support.workers.dev/koinly-tier-calculator/
- Exports ready-to-import `01_koinly_universal_2026.csv`, `02_cointracker_2026.csv`, `03_awaken_tax_2026.csv`, `04_raw_hourly_funding_audit_2026.csv`, and `README_CPA_AUDIT_NOTES.txt` (with CWE-1236 Excel formula-injection protection, non-USD CAD/EUR/GBP FX import caution, and honest preview truncation detection).
- One-time unlocks (no subscription): `$9` Starter (up to 1,000 rows), `$15` Pro Unlimited (1 wallet), `$29` 5-Wallet Bundle.

---

## Disclaimer

This tool provides objective transaction data diagnostics and formatting only. It is **not** licensed tax, legal, or financial advice. Always review exported ledgers with a qualified CPA or tax professional.