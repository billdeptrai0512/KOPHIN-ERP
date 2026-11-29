// node --test tests/stats.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { periods, summarize, delta } from "../lib/stats.ts";

// 00:30 ngày 29/11 giờ VN = 17:30 ngày 28/11 UTC
const now = Date.parse("2026-11-28T17:30:00Z");
const order = (created_at, total_amount, status = "confirmed") => ({
  status,
  total_amount,
  created_at,
  order_items: [{ quantity: "2" }],
});

test("hôm nay bắt đầu lúc 0h giờ VN, so cùng thứ tuần trước", () => {
  const p = periods("today", now);
  assert.equal(new Date(p.start).toISOString(), "2026-11-28T17:00:00.000Z");
  assert.equal(p.start - p.prevStart, 7 * 86_400_000);
  assert.equal(p.start - periods("yesterday", now).start, 86_400_000);
});

test("cộng theo giờ VN, bỏ đơn huỷ và đơn ngoài kỳ", () => {
  const { start, days } = periods("today", now);
  const { total, series } = summarize(
    [
      order("2026-11-28T17:10:00Z", "320000"),
      order("2026-11-28T17:20:00Z", 999, "cancelled"),
      order("2026-11-28T16:59:00Z", 999),
    ],
    start,
    days
  );
  assert.deepEqual(total, { sales: 320000, count: 1, qty: 2 });
  assert.equal(series.sales[0], 320000);
});

test("kỳ nhiều ngày gom theo ngày", () => {
  const p = periods("7d", now);
  const { series } = summarize([order("2026-11-28T17:10:00Z", 5)], p.start, p.days);
  assert.equal(series.sales.length, 7);
  assert.equal(series.sales[6], 5);
});

test("delta", () => {
  assert.equal(delta(50, 100), -50);
  assert.equal(delta(5, 0), null);
});
