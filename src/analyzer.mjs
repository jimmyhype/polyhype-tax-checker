/**
 * PolyHype Tax Checker Core (MIT License - Hype Support)
 * Zero-dependency 2026 Polymarket & Hyperliquid tax readiness analyzer.
 *
 * Notice: Objective transaction diagnostics only. Not licensed tax or legal advice.
 */

export const KOINLY_TIERS = [
  { name: "Free (Preview Only)", maxTx: 0, priceUsd: 0 },
  { name: "Newbie", maxTx: 100, priceUsd: 49 },
  { name: "Holder", maxTx: 1000, priceUsd: 99 },
  { name: "Trader", maxTx: 3000, priceUsd: 199 },
  { name: "Trader+ (10k)", maxTx: 10000, priceUsd: 279 },
  { name: "Pro (25k+)", maxTx: Infinity, priceUsd: 499 },
];

export function estimateKoinlyTier(txCount) {
  if (txCount <= 0) return { name: "None", maxTx: 0, priceUsd: 0 };
  for (const tier of KOINLY_TIERS) {
    if (tier.maxTx > 0 && txCount <= tier.maxTx) return tier;
  }
  return KOINLY_TIERS[KOINLY_TIERS.length - 1];
}

/**
 * Un-netted dual-column funding rollup simulator.
 * Groups hourly funding entries by UTC day ("daily") or month ("monthly")
 * WITHOUT netting received vs paid: emits separate gross received and gross paid sums.
 */
export function rollupFundingDualColumn(entries, granularity = "daily") {
  const buckets = new Map();
  let totalGrossReceived = 0;
  let totalGrossPaid = 0;

  for (const item of entries) {
    const ts = typeof item.time === "number" ? item.time : Date.parse(item.timestamp || item.date || "");
    if (!Number.isFinite(ts)) continue;
    const iso = new Date(ts).toISOString();
    const period = granularity === "monthly" ? iso.slice(0, 7) : iso.slice(0, 10);
    const coin = String(item.coin || item.asset || "PERP").toUpperCase();
    const amount = Number(item.usdc ?? item.amount ?? 0);
    if (!Number.isFinite(amount) || amount === 0) continue;

    const key = `${period}|${coin}`;
    let b = buckets.get(key);
    if (!b) {
      b = { period, coin, grossReceived: 0, grossPaid: 0, rawCount: 0 };
      buckets.set(key, b);
    }
    b.rawCount += 1;
    if (amount > 0) {
      b.grossReceived += amount;
      totalGrossReceived += amount;
    } else {
      b.grossPaid += Math.abs(amount);
      totalGrossPaid += Math.abs(amount);
    }
  }

  let emittedRows = 0;
  const rows = [];
  for (const b of buckets.values()) {
    if (b.grossReceived > 0) emittedRows += 1;
    if (b.grossPaid > 0) emittedRows += 1;
    rows.push({
      period: b.period,
      coin: b.coin,
      grossReceived: Number(b.grossReceived.toFixed(6)),
      grossPaid: Number(b.grossPaid.toFixed(6)),
      rawCount: b.rawCount,
    });
  }

  return {
    granularity,
    rawCount: entries.length,
    emittedRows,
    totalGrossReceived: Number(totalGrossReceived.toFixed(6)),
    totalGrossPaid: Number(totalGrossPaid.toFixed(6)),
    buckets: rows.sort((a, b) => a.period.localeCompare(b.period)),
  };
}

/**
 * Simple RFC-4180 CSV parser (handles quoted commas and CRLF).
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  if (rows.length < 2) return { headers: rows[0] || [], records: [] };
  const headers = rows[0];
  const records = rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? "";
    });
    return obj;
  });
  return { headers, records };
}

/**
 * Audit a Polymarket or Hyperliquid local CSV export for common 2026 tax pitfalls.
 */
export function auditLocalCsv(csvText, granularity = "daily") {
  const { headers, records } = parseCsv(csvText);
  const lowerHeaders = headers.map((h) => h.toLowerCase());
  const issues = [];

  // Check for spreadsheet formula injection characters (CWE-1236)
  let formulaCells = 0;
  for (const r of records) {
    for (const v of Object.values(r)) {
      if (typeof v === "string" && /^[=+\-@\t\r]/.test(v) && !/^-[0-9]/.test(v)) {
        formulaCells += 1;
      }
    }
  }
  if (formulaCells > 0) {
    issues.push(`Detected ${formulaCells} cell(s) starting with spreadsheet formula characters (=, +, @). Sanitize before opening in Excel.`);
  }

  // Detect Polymarket activity style
  const isPolymarket = lowerHeaders.some((h) => h.includes("market") || h.includes("outcome") || h.includes("action") || h.includes("condition"));
  const isHyperliquidFunding = lowerHeaders.some((h) => h.includes("funding") || (lowerHeaders.includes("coin") && lowerHeaders.includes("usdc")));

  if (isPolymarket) {
    let splits = 0;
    let merges = 0;
    let redeems = 0;
    let zeroExpirations = 0;

    for (const r of records) {
      const action = String(r.action || r.type || r.Action || r.Type || "").toUpperCase();
      const usdc = Number(r.usdc || r.usdcAmount || r.usdc_size || r.Amount || r.amount || 0);
      if (action.includes("SPLIT")) splits += 1;
      if (action.includes("MERGE")) merges += 1;
      if (action.includes("REDEEM")) {
        redeems += 1;
        if (usdc === 0) zeroExpirations += 1;
      }
      if (action.includes("EXPIRE") || action.includes("LOST")) zeroExpirations += 1;
    }

    if (records.length >= 1000) {
      issues.push("Row count is >= 1,000: Polymarket UI exports often truncate at 1,000 rows. Verify via Polymarket Data API v2 or local full-history CSV exports.");
    }
    if (splits > 0 || merges > 0) {
      issues.push(`Found ${splits} SPLIT and ${merges} MERGE events: generic crypto tax tools often misclassify these as taxable disposals instead of collateral splits/merges.`);
    }
    if (zeroExpirations > 0) {
      issues.push(`Found ${zeroExpirations} $0 resolved/expired losing position(s): verify realized capital loss cost basis is captured so you do not overpay tax.`);
    }

    const tier = estimateKoinlyTier(records.length);
    return {
      detectedFormat: "polymarket",
      totalRows: records.length,
      splits,
      merges,
      redeems,
      zeroExpirations,
      koinlyRawTier: tier,
      issues,
    };
  }

  if (isHyperliquidFunding) {
    const normalized = records.map((r) => ({
      time: Number(r.time || r.timestamp) || Date.parse(r.time || r.date || r.Date || ""),
      coin: r.coin || r.Coin || r.asset || "PERP",
      usdc: Number(r.usdc ?? r.USDC ?? r.funding ?? r.amount ?? 0),
    }));
    const rollup = rollupFundingDualColumn(normalized, granularity);
    const rawTier = estimateKoinlyTier(rollup.rawCount);
    const rolledTier = estimateKoinlyTier(rollup.emittedRows);
    const estimatedSavingsUsd = Math.max(0, rawTier.priceUsd - rolledTier.priceUsd);

    if (rollup.rawCount > 500) {
      issues.push(
        `Hourly funding bloat: ${rollup.rawCount} raw rows push Koinly to ${rawTier.name} ($${rawTier.priceUsd}/yr). ` +
          `Un-netted dual-column ${granularity} rollup reduces this to ${rollup.emittedRows} rows (${rolledTier.name}, $${rolledTier.priceUsd}/yr) — saving ~$${estimatedSavingsUsd}/yr.`
      );
    }

    return {
      detectedFormat: "hyperliquid-funding",
      totalRows: rollup.rawCount,
      rollup,
      koinlyRawTier: rawTier,
      koinlyRolledTier: rolledTier,
      estimatedSavingsUsd,
      issues,
    };
  }

  return {
    detectedFormat: "generic-csv",
    totalRows: records.length,
    koinlyRawTier: estimateKoinlyTier(records.length),
    issues: issues.length ? issues : ["Generic CSV parsed cleanly. No Polymarket/Hyperliquid-specific headers matched."],
  };
}
