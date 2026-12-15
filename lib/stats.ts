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

// ponytail: chặn kỳ tuỳ chỉnh ở 1 năm vì số được gom ở JS từ từng đơn; cần
// xem dài hơn thì chuyển sang RPC gom sẵn theo ngày.
const MAX_DAYS = 366;

// "YYYY-MM-DD" → 0h ngày đó giờ VN; null nếu không hợp lệ.
const vnDay = (s?: string) => {
  const t = s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(`${s}T00:00:00+07:00`) : NaN;
  return Number.isNaN(t) ? null : t;
};

export const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();

// Ngược lại của vnDay: mốc 0h VN → "YYYY-MM-DD" cho <input type="date">.
export const isoDay = (t: number) => new Date(t + VN).toISOString().slice(0, 10);

export function periods(range: string, from?: string, to?: string, now = Date.now()) {
  const today = Math.floor((now + VN) / DAY) * DAY - VN;
  const a = vnDay(from), b = vnDay(to);
  if (range === "custom" && a !== null && b !== null) {
    const start = Math.min(a, b);
    const days = Math.min(Math.abs(b - a) / DAY + 1, MAX_DAYS);
    const shift = days === 1 ? 7 : days;
    return { start, prevStart: start - shift * DAY, days, shift };
  }
  const { days, back } = RANGES.find((r) => r.slug === range) ?? RANGES[0];
  const start = today - (back + days - 1) * DAY;
  // Xem 1 ngày thì so với cùng thứ tuần trước; nhiều ngày thì so kỳ liền trước.
  const shift = days === 1 ? 7 : days;
  return { start, prevStart: start - shift * DAY, days, shift };
}

// Lọc theo giờ (VN): cắt ở hai đầu kỳ — từ `tfrom` ngày đầu tới hết phút `tto`
// ngày cuối, giống bộ lọc giờ bên Đơn hàng. Giờ trống/sai thì lấy trọn ngày.
export function inHours<T extends { created_at: string }>(orders: T[], start: number, days: number, tfrom?: string, tto?: string) {
  const at = (s: string | undefined, fallback: string) => {
    const [h, min] = (s && /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : fallback).split(":").map(Number);
    return h * HOUR + min * 60_000;
  };
  const lo = start + at(tfrom, "00:00");
  const hi = start + (days - 1) * DAY + at(tto, "23:59") + 60_000;
  return orders.filter((o) => {
    const t = Date.parse(o.created_at);
    return t >= lo && t < hi;
  });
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

// Dự báo đặt hàng: tốc độ dùng trung bình/ngày trong `window` ngày qua, số ngày
// tồn kho còn đủ dùng, và lượng cần nhập để đủ dùng `cover` ngày tới.
// ponytail: trung bình phẳng, không tính mùa vụ/xu hướng — đủ để biết món nào
// sắp hết; cần chính xác hơn thì dùng trung bình có trọng số theo tuần.
export function forecast(
  sold: Map<string, number>,
  stock: Map<string, number>,
  window: number,
  cover: number
) {
  return [...sold]
    .filter(([, q]) => q > 0)
    .map(([id, q]) => {
      const perDay = q / window;
      const left = stock.get(id) ?? 0;
      return {
        id,
        perDay,
        stock: left,
        daysLeft: left / perDay,
        suggest: Math.max(0, Math.ceil(perDay * cover - left)),
      };
    })
    .sort((x, y) => x.daysLeft - y.daysLeft);
}
