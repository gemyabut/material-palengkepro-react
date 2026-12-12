// BUG-167 / BUG-169 (Heart MDU-045, MDU-047): numbers for the Aging Dashboard's cards.

// BUG-168 (D168-4) / BUG-205: with "Past due only" on, the first bucket holds only invoices already past due (1–30 days).
export const PAST_DUE_CURRENT_LABEL = "1–30 Days Past Due";

const centavos = (v) => Math.round(Number(v ?? 0) * 100);

// Tenants whose amount in this bucket is above zero (a tenant owing in two buckets counts in both).
export function tenantsInBucket(byTenant, key) {
  return (byTenant || []).filter((row) => centavos(row?.[key]) > 0).length;
}

export const tenantsLabel = (n) => `${n} tenant${n !== 1 ? "s" : ""}`;

// "Past due" share of AR with two decimals, from whole centavos so float rounding can't cross the
// edges: 100.00 only when everything is past due, 0.00 only when nothing is, otherwise 0.01..99.99.
export function pastDueShare(pastDue, total) {
  const p = centavos(pastDue);
  const t = centavos(total);
  if (t <= 0 || p <= 0) return "0.00";
  if (p >= t) return "100.00";
  const hundredths = Math.floor((p * 20000 + t) / (2 * t)); // round(p / t * 10000)
  const clamped = Math.min(9999, Math.max(1, hundredths));
  return `${Math.floor(clamped / 100)}.${String(clamped % 100).padStart(2, "0")}`;
}
