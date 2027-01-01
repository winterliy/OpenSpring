// Standalone Node tests. No browser, account, network or database required.
import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchAll,
  occurrences,
  totals,
  pack,
  unpack,
  marker,
  monthBounds,
} from "./records.ts";

for (const size of [0, 1, 499, 500, 501, 1000, 1001, 1537]) {
  test(`pagination preserves all ${size} rows in order with minimal requests`, async () => {
    const rows = Array.from({ length: size }, (_, n) => ({
      id: String(n),
      day: n < 1000 ? "2027-02-01" : "2026-12-31",
      amount: n % 2 ? -1 : 3,
    }));
    let requests = 0;
    const loaded = await fetchAll(async (offset, limit) => {
      assert.equal(limit, 500);
      assert.equal(offset, 500 * requests++);
      return rows.slice(offset, offset + limit);
    });
    assert.deepEqual(loaded, rows);
    assert.equal(requests, Math.floor(size / 500) + 1);
    if (size === 1001) {
      const older = loaded.filter((row) => row.day === "2026-12-31");
      assert.equal(older.length, 1);
      assert.equal(
        older.reduce((sum, row) => sum + row.amount, 0),
        3,
      );
    }
  });
}

test("a failed second page cannot produce a seemingly complete ledger", async () => {
  await assert.rejects(
    fetchAll(async (offset, limit) => {
      if (offset) throw new Error("offline");
      return Array.from({ length: limit }, (_, i) => ({ id: String(i) }));
    }),
  );
});

test("daily recurrence crosses a month and a daylight-saving boundary", () => {
  assert.deepEqual(
    occurrences("2026-12-31", "daily", "2026-12-01", "2027-01-02"),
    ["2026-12-31", "2027-01-01", "2027-01-02"],
  );
  assert.deepEqual(
    occurrences("2024-03-01", "daily", "2024-03-09", "2024-03-12"),
    ["2024-03-09", "2024-03-10", "2024-03-11", "2024-03-12"],
  );
});

test("weekly recurrence stays anchored and the end date is inclusive", () => {
  assert.deepEqual(
    occurrences(
      "2026-12-30",
      "weekly",
      "2027-01-02",
      "2027-01-25",
      "2027-01-13",
    ),
    ["2027-01-06", "2027-01-13"],
  );
});

test("a missing day in February does not shift later monthly events", () => {
  assert.deepEqual(
    occurrences("2027-01-31", "monthly", "2027-01-31", "2027-06-30"),
    ["2027-01-31", "2027-03-31", "2027-05-31"],
  );
});

test("a leap birthday skips non-leap years including 2100", () => {
  assert.deepEqual(
    occurrences("2096-02-29", "yearly", "2096-01-01", "2104-12-31"),
    ["2096-02-29", "2104-02-29"],
  );
});

test("an event outside the window is absent, a one-day window includes its occurrence", () => {
  for (const rule of ["daily", "weekly", "monthly", "yearly"]) {
    const day = "2027-01-05";
    assert.deepEqual(occurrences(day, rule, day, day), [day]);
    assert.deepEqual(occurrences(day, rule, "2026-12-01", "2027-01-04"), []);
    assert.deepEqual(
      occurrences(day, rule, "2027-02-01", "2027-02-28", day),
      [],
    );
  }
});

test("weekly schedules do not also repeat on non-matching anniversaries", () => {
  assert.deepEqual(
    occurrences("2026-01-01", "weekly", "2027-01-01", "2027-01-07"),
    ["2027-01-07"],
  );
});

test("pagination handles overlapping records without double counting", async () => {
  const rows = Array.from({ length: 500 }, (_, id) => ({ id: String(id) }));
  const loaded = await fetchAll(async (offset) =>
    offset ? [rows[499], { id: "500" }] : rows,
  );
  assert.equal(loaded.length, 501);
  assert.equal(new Set(loaded.map((row) => row.id)).size, 501);
  let calls = 0;
  await assert.rejects(
    fetchAll(async () => {
      assert.ok(++calls <= 2);
      return rows;
    }),
  );
  assert.equal(calls, 2);
});

test("large ledger balances use lossless totals beyond Number.MAX_SAFE_INTEGER", () => {
  const rows = Array(10001).fill({ amount: 999999999999 });
  const income = 10001n * 999999999999n;
  assert.deepEqual(totals([...rows, { amount: -1000 }]), {
    income,
    expense: 1000n,
    balance: income - 1000n,
  });
});

test("leap-month boundaries and invalid calendar days", () => {
  assert.deepEqual(monthBounds("2024-02"), ["2024-02-01", "2024-02-29"]);
  assert.deepEqual(monthBounds("2026-12"), ["2026-12-01", "2026-12-31"]);
  assert.deepEqual(
    occurrences("2027-02-29", "daily", "2027-02-01", "2027-03-02"),
    [],
  );
});

test("calendar marker in ordinary prose survives a save/load cycle", () => {
  const prose = marker + '{"rule":"daily"}\n일반 메모';
  const decoded = unpack(pack(prose, {}));
  assert.equal(decoded.text, prose);
  assert.equal(decoded.meta.rule, undefined);
  const schedule = {
    task: true,
    rule: "weekly",
    done: false,
    until: "2027-01-01",
  };
  assert.deepEqual(unpack(pack(prose, schedule)), {
    text: prose,
    meta: schedule,
  });
});
