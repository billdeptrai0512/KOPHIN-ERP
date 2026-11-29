// Số liệu màn thống kê mobile. Mốc ngày/giờ tính theo giờ VN (UTC+7, không DST)
// vì server chạy UTC.
const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
const VN = 7 * HOUR;

export const RANGES = [
  // days: độ dài kỳ; back: kỳ kết thúc cách hôm nay bao nhiêu ngày.
  { slug: "today", label: "Hôm nay", days: 1, back: 0 },
  { slug: "yesterday", label: "Hôm qua", days: 1, back: 1 },
  { slug: "7d", label: "7 ngày", days: 7, back: 0 },
  { slug: "30d", label: "30 ngày", days: 30, back: 0 },
] as const;

export const METRICS = [
  { slug: "sales", label: "Doanh số" },
  { slug: "count", label: "Đơn hàng" },
  { slug: "qty", label: "Số lượng" },
] as const;

export type Metric = (typeof METRICS)[number]["slug"];

export type StatOrder = {
  status: string;
  total_amount: number | string;
  created_at: string;
  order_items: { quantity: number | string }[] | null;
};

export function periods(range: string, now = Date.now()) {
  const today = Math.floor((now + VN) / DAY) * DAY - VN;
  const { days, back } = RANGES.find((r) => r.slug === range) ?? RANGES[0];
  const start = today - (back + days - 1) * DAY;
  // Xem 1 ngày thì so với cùng thứ tuần trước; nhiều ngày thì so kỳ liền trước.
  const shift = days === 1 ? 7 : days;
  return { start, prevStart: start - shift * DAY, days, shift };
}

export function summarize(orders: StatOrder[], start: number, days: number) {
  const step = days === 1 ? HOUR : DAY;
  const size = days === 1 ? 24 : days;
  const empty = () => Array<number>(size).fill(0);
  const series: Record<Metric, number[]> = { sales: empty(), count: empty(), qty: empty() };
  const total: Record<Metric, number> = { sales: 0, count: 0, qty: 0 };

  for (const o of orders) {
    const i = Math.floor((Date.parse(o.created_at) - start) / step);
    if (o.status === "cancelled" || i < 0 || i >= size) continue;
    const add = {
      sales: Number(o.total_amount),
      count: 1,
      qty: (o.order_items ?? []).reduce((s, it) => s + Number(it.quantity), 0),
    };
    for (const { slug } of METRICS) {
      series[slug][i] += add[slug];
      total[slug] += add[slug];
    }
  }
  return { series, total };
}

// % thay đổi; null khi kỳ trước bằng 0 (không có gì để so).
export const delta = (cur: number, prev: number) => (prev === 0 ? null : ((cur - prev) / prev) * 100);
