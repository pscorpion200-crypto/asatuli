import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log("PASS", name);
  } catch (error) {
    failures.push({ name, error });
    console.error("FAIL", name, error);
  }
}

const html = readFileSync(resolve(root, "asatuli_plus.html"), "utf8");

console.log("Plain-text report export (FIX-D)");
await test("report .txt uses real newlines, raw driver names, and an honest per-driver label", () => {
  const start = html.indexOf("const driverText=");
  const end = html.indexOf("const blob=new Blob([txt]", start);
  assert.ok(start >= 0 && end > start, "report export block found");
  const code = html.slice(start, end);
  const run = new Function(
    "byDriver", "money", "period", "vehicle", "trips", "km", "loadedMeters", "rev", "fuel", "mnt", "other",
    code + "; return txt;",
  );
  const txt = run(
    { a: { name: "Ali & <Sons>", trips: 2, km: 30, loaded: 12, rev: 50, other: 5 } },
    (n) => Number(n).toFixed(3), "2026-11", "all", [1, 2], 30, 12, 50, 10, 5, 5,
  );
  assert.ok(!txt.includes("\\n"), "no literal backslash-n sequences");
  assert.ok(txt.split("\n").length >= 12, "report is multi-line");
  assert.ok(txt.includes("Ali & <Sons>") && !txt.includes("&amp;"), "driver name is plain text, not HTML-escaped");
  assert.ok(!/\\| صافي /.test(txt), "per-driver figure is no longer labelled 'net'");
});

console.log("Archived operations SQL (FIX-E)");
await test("every supabase/operations/*.sql is guarded and documented", () => {
  const dir = resolve(root, "supabase/operations");
  const sql = readdirSync(dir).filter((f) => f.endsWith(".sql"));
  assert.ok(sql.length >= 8, "operations scripts present");
  for (const f of sql) {
    const t = readFileSync(resolve(dir, f), "utf8");
    assert.match(t, /ARCHIVED SCRIPT -- DO NOT RUN/, f + " lacks the header");
    const guard = t.indexOf("$asatuli_archive_guard$");
    const exception = t.indexOf("RAISE EXCEPTION", guard);
    const endGuard = t.indexOf("$asatuli_archive_guard$;", exception);
    assert.ok(guard >= 0 && exception > guard && endGuard > exception, f + " lacks the guard");
    assert.ok(t.indexOf("asatuli_archive_guard") < t.search(/CREATE (OR REPLACE )?(POLICY|FUNCTION|TRIGGER)|ALTER |DROP |GRANT |REVOKE /), f + ": guard must come before the first statement");
  }
  assert.ok(existsSync(resolve(dir, "README.md")));
});

console.log("Edge Function request validation (FIX-F)");
const rv = await import("../supabase/functions/_shared/request-validation.mjs");
await test("normalizePhoneKey treats Jordanian formats as the same number", () => {
  const same = ["0791234567", "+962 79 123 4567", "00962791234567", "962791234567", "791234567", "+962 (0)79 123 4567", "079-123-4567"];
  for (const v of same) assert.equal(rv.normalizePhoneKey(v), "962791234567", v);
  assert.notEqual(rv.normalizePhoneKey("0791234568"), "962791234567");
  assert.equal(rv.normalizePhoneKey("abc"), "");
  assert.equal(rv.normalizePhoneKey(null), "");
  assert.equal(rv.normalizePhoneKey("+1 415 555 0100"), "14155550100", "foreign numbers compare by digits only");
});
await test("isReasonableTripDate rejects impossible, ancient and far-future dates", () => {
  const now = new Date("2026-11-29T10:00:00Z");
  assert.ok(rv.isReasonableTripDate("2026-11-29", now));
  assert.ok(rv.isReasonableTripDate("2026-11-30", now), "tomorrow tolerated (time zones)");
  assert.ok(rv.isReasonableTripDate("2020-01-01", now));
  assert.ok(!rv.isReasonableTripDate("2026-12-01", now), "2 days ahead rejected");
  assert.ok(!rv.isReasonableTripDate("2019-12-31", now));
  assert.ok(!rv.isReasonableTripDate("0001-01-01", now));
  assert.ok(!rv.isReasonableTripDate("2026-02-30", now), "impossible calendar date");
  assert.ok(!rv.isReasonableTripDate("2026-1-5", now) && !rv.isReasonableTripDate("", now) && !rv.isReasonableTripDate(null, now));
});
await test("both Edge Functions actually use the shared validation", () => {
  const trip = readFileSync(resolve(root, "supabase/functions/driver-save-trip-with-invoices/index.ts"), "utf8");
  const owner = readFileSync(resolve(root, "supabase/functions/owner-create-driver/index.ts"), "utf8");
  assert.match(trip, /from "\.\.\/_shared\/request-validation\.mjs"/);
  assert.match(trip, /isReasonableTripDate\(day\)/);
  assert.match(owner, /from "\.\.\/_shared\/request-validation\.mjs"/);
  assert.match(owner, /normalizePhoneKey\(row\.phone\) === wantedPhoneKey/);
  assert.ok(!/\.eq\("phone", phone\)/.test(owner), "exact-string phone match must be gone");
});

console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) process.exit(1);
