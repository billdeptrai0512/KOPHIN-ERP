// Chạy: node lib/stats.check.mts
import assert from "node:assert/strict";
// @ts-expect-error -- Node chạy thẳng file .ts nên cần đuôi; tsc của Next không bật allowImportingTsExtensions.
import { DAY, forecast, isoDay, periods } from "./stats.ts";

// Kỳ tuỳ chỉnh: gồm cả 2 đầu mút, đảo ngược thì tự đổi chỗ, so với kỳ liền trước.
const p = periods("custom", "2026-12-10", "2026-12-01");
assert.equal(isoDay(p.start), "2026-12-01");
assert.equal(p.days, 10);
assert.equal(isoDay(p.prevStart), "2026-11-21");

// 1 ngày: so với cùng thứ tuần trước.
assert.equal(periods("custom", "2026-12-01", "2026-12-01").shift, 7);

// Ngày sai thì rơi về "Hôm nay"; kỳ quá dài bị chặn ở 366 ngày.
assert.equal(periods("custom", "2026-13-40", "2026-12-01").days, 1);
assert.equal(periods("custom", "2020-01-01", "2026-12-01").days, 366);
assert.equal(periods("custom", "2026-12-01", "2026-12-03").start + 2 * DAY, Date.parse("2026-12-03T00:00:00+07:00"));

// Dự báo: bán 30 trong 30 ngày = 1/ngày; tồn 5 → đủ 5 ngày, cần 14 - 5 = 9.
const [a, b] = forecast(
  new Map([["a", 30], ["b", 60], ["z", 0]]),
  new Map([["a", 5], ["b", 100]]),
  30,
  14
);
assert.deepEqual(a, { id: "a", perDay: 1, stock: 5, daysLeft: 5, suggest: 9 });
assert.equal(b.id, "b");
assert.equal(b.suggest, 0);
console.log("stats ok");
