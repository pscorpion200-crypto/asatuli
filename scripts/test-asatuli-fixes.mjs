import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  isCalendarDate,
  isReasonableTripDate,
  normalizePhoneKey,
} from "../supabase/functions/_shared/request-validation.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log("PASS", name);
}

// Phone normalization
test("Jordanian phone formats resolve to one comparison key", () => {
  const formats = [
    "0791234567",
    "+962 79 123 4567",
    "00962791234567",
    "962791234567",
    "791234567",
    "+962 (0)79 123 4567",
    "079-123-4567",
  ];
  for (const phone of formats) assert.equal(normalizePhoneKey(phone), "962791234567", phone);
  assert.notEqual(normalizePhoneKey("0791234568"), "962791234567");
  assert.equal(normalizePhoneKey("abc"), "");
  assert.equal(normalizePhoneKey(null), "");
  assert.equal(normalizePhoneKey("+1 415 555 0100"), "14155550100");
});

// Trip date validation
test("trip dates reject invalid, ancient, and far-future dates", () => {
  const now = new Date("2026-11-29T10:00:00.000Z");
  assert.equal(isCalendarDate("2026-02-30"), false);
  assert.equal(isCalendarDate("2026-11-29"), true);
  assert.equal(isReasonableTripDate("2026-11-29", now), true);
  assert.equal(isReasonableTripDate("2026-11-30", now), true);
  assert.equal(isReasonableTripDate("2026-12-01", now), false);
  assert.equal(isReasonableTripDate("2019-12-31", now), false);
  assert.equal(isReasonableTripDate("0001-01-01", now), false);
  assert.equal(isReasonableTripDate("2026-1-5", now), false);
  assert.equal(isReasonableTripDate("", now), false);
  assert.equal(isReasonableTripDate(null, now), false);
});

// Exercise the actual report-export expression from the page source.
test("driver text export preserves raw names and avoids a misleading net label", () => {
  const html = readFileSync(resolve(root, "asatuli_plus.html"), "utf8");
  const start = html.indexOf("const driverText=");
  const end = html.indexOf("\n const txt=", start);
  assert.ok(start >= 0 && end > start, "driverText expression found");
  const statement = html.slice(start, end);
  const makeText = new Function("byDriver", "money", statement + "; return driverText;");
  const output = makeText(
    { a: { name: "Ali & <Sons>", trips: 2, km: 30, loaded: 12, rev: 50, other: 5 } },
    (n) => Number(n).toFixed(3),
  );
  assert.ok(output.includes("Ali & <Sons>"));
  assert.ok(!output.includes("&amp;"));
  assert.ok(output.includes("الإيراد بعد المصروف الآخر"));
  assert.ok(!output.includes("| صافي "));
});

// Wire shared validation into both Edge Functions.
test("both Edge Functions use the shared validation helpers", () => {
  const owner = readFileSync(resolve(root, "supabase/functions/owner-create-driver/index.ts"), "utf8");
  const trip = readFileSync(resolve(root, "supabase/functions/driver-save-trip-with-invoices/index.ts"), "utf8");
  assert.ok(owner.includes('from "../_shared/request-validation.mjs"'));
  assert.ok(owner.includes("normalizePhoneKey(row.phone) === wantedPhoneKey"));
  assert.ok(owner.includes(": []"), "empty phone keys must not match empty stored values");
  assert.ok(!owner.includes('.eq("phone", phone)'));
  assert.ok(trip.includes('from "../_shared/request-validation.mjs"'));
  assert.ok(trip.includes("isReasonableTripDate(day)"));
});

// Prevent accidental reruns of archived operational SQL.
test("all archived operations SQL files are guarded and documented", () => {
  const dir = resolve(root, "supabase/operations");
  const sqlFiles = readdirSync(dir).filter((name) => name.endsWith(".sql"));
  assert.equal(sqlFiles.length, 8);
  for (const name of sqlFiles) {
    const sql = readFileSync(resolve(dir, name), "utf8");
    assert.ok(sql.startsWith("-- =============================================================================\n-- ARCHIVED SCRIPT -- DO NOT RUN."), name);
    const guard = sql.indexOf("$asatuli_archive_guard$");
    const firstOperation = sql.search(/CREATE (OR REPLACE )?(POLICY|FUNCTION|TRIGGER)|ALTER |DROP |GRANT |REVOKE /);
    assert.ok(guard >= 0 && firstOperation > guard, name);
  }
  assert.ok(existsSync(resolve(dir, "README.md")));
});

// Cache-buster stays consistent across the automatic redirect.
test("index redirect uses one consistent cache version", () => {
  const index = readFileSync(resolve(root, "index.html"), "utf8");
  const versions = new Set(index.match(/asatuli_plus\.html\?v=([\d-]+)/g) || []);
  assert.equal(versions.size, 1);
  assert.ok(index.includes("20261128-38"));
});

console.log("\n" + passed + " focused fix checks passed");
