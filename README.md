# PolyHype Tax Checker v0.3.0 (2026 Polymarket & Hyperliquid Tax Diagnostics)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Free, zero-dependency, 100% local Node.js CLI & library for **2026 crypto tax readiness** (first active reporting year for IRS Form 1099-DA, OECD CARF, and EU DAC8) on **Polymarket** and **Hyperliquid**.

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

# 2. Check a public Hyperliquid wallet's 2026 hourly funding bloat & Koinly tier savings
npx polyhype-tax-checker --wallet 0xYOUR_PUBLIC_ADDRESS --year 2026 --granularity monthly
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

## Want the Full Multi-Format Tax ZIP (Koinly + CoinTracker + Awaken + Raw Audit CSV)?

Use our hosted **PolyHypeLedger v0.3.0** web app — **no signup, no KYC, zero server storage of your trade history**, with **1-click anti-drainer browser wallet checkout** (direct exact-amount USDC `transfer` only, zero token approval requested) and **EIP-681 mobile QR codes** on Polygon, Arbitrum, and Base:

- **Live Preview & Calculator (v0.3.0)**: https://polyhype-ledger.hype-support.workers.dev
- Exports ready-to-import `01_koinly_universal_2026.csv`, `02_cointracker_2026.csv`, `03_awaken_tax_2026.csv`, `04_raw_hourly_funding_audit_2026.csv`, and `README_CPA_AUDIT_NOTES.txt` (with CWE-1236 Excel formula-injection protection and honest preview truncation detection).

---

## Disclaimer

This tool provides objective transaction data diagnostics and formatting only. It is **not** licensed tax, legal, or financial advice. Always review exported ledgers with a qualified CPA or tax professional.
