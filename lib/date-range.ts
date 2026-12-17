import { isoDay } from "@/lib/stats";

// Lọc theo ngày tạo (giờ VN) cho các trang chứng từ: from/to là "YYYY-MM-DD", bỏ trống = không chặn.
export function inDateRange(iso: string | null | undefined, from = "", to = "") {
  if (!from && !to) return true;
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return false;
  const d = isoDay(t);
  return (!from || d >= from) && (!to || d <= to);
}

// Tham số from/to hợp lệ mới nhận, còn lại coi như không lọc.
export const dayParam = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "");

// Bỏ các tham số rỗng — dùng làm `extra` của pillHref để URL sạch.
export const keepParams = (o: Record<string, string | undefined>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v)) as Record<string, string>;
