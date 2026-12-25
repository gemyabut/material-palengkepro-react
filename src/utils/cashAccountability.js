// W-67 (Q5 LABEL with DATE NOTE, MDU-082): the cash total the Cash Position screen and the Dashboard show.
// Both screens use these words and these two functions, so they can't show different sums or words.
export const ACCOUNTABILITY_NAME = "Recorded cash accountability: collectors + safe";
export const ACCOUNTABILITY_NAME_COLLECTOR = "Recorded cash accountability: your own"; // [D-1] OWN
export const ACCOUNTABILITY_DISCLAIMER =
  "From the records, not a cash count. Includes unsettled collector shortages.";
export const DATE_NOTE = "Doesn't show the balance of a past day.";

const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

// totals[type] as a number, or null when it can't be used. Checked first, converted after:
// Number(null), Number("") and Number([]) are 0, and that must never pass for an amount.
export function cashAmount(data, type) {
  const value = data?.totals?.[type];
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && PLAIN_NUMBER.test(value.trim())) return Number(value.trim());
  return null;
}

// Collectors + safe, or null when one of the two can't be used. Never a part of the sum.
export function accountabilityTotal(data) {
  const pocket = cashAmount(data, "COLLECTOR_POCKET");
  const safe = cashAmount(data, "OPERATOR_SAFE");
  if (pocket === null || safe === null) return null;
  return Math.round((pocket + safe) * 100) / 100;
}
