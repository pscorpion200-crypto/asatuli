// Pure helpers shared by the Edge Functions. No Deno or network APIs here so they can be
// unit-tested with plain Node (scripts/test-asatuli-behavior.mjs).

/** Oldest trip date the system accepts (business rule; change here only). */
export const MIN_TRIP_DATE = "2020-01-01";

/**
 * Strict YYYY-MM-DD check that also rejects impossible calendar dates (2026-02-30).
 * @param {string} value
 * @returns {boolean}
 */
export function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * A trip date must be a real date, not before MIN_TRIP_DATE and not after tomorrow (UTC), which
 * tolerates time zones ahead of UTC (Jordan is UTC+3) without accepting far-future typos.
 * @param {string} value
 * @param {Date} [now]
 * @returns {boolean}
 */
export function isReasonableTripDate(value, now = new Date()) {
  if (!isCalendarDate(value)) return false;
  if (value < MIN_TRIP_DATE) return false;
  const latest = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return value <= latest;
}

/**
 * Canonical comparison key for a phone number so that "0791234567", "+962 79 123 4567",
 * "00962791234567" and "962791234567" are recognised as the same Jordanian mobile number.
 * Non-Jordanian numbers are compared by their digits only. Returns "" when there are no digits.
 * Used ONLY for matching; the stored value is never rewritten.
 * @param {unknown} phone
 * @returns {string}
 */
export function normalizePhoneKey(phone) {
  let digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("962")) {
    const rest = digits.slice(3).replace(/^0/, ""); // "+962 (0)79…" typed with the trunk zero
    return "962" + rest;
  }
  if (digits.startsWith("0") && digits.length === 10) return "962" + digits.slice(1);
  if (digits.startsWith("7") && digits.length === 9) return "962" + digits;
  return digits;
}
