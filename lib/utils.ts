import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { createClient } from "@/lib/supabase/server"

type Db = Awaited<ReturnType<typeof createClient>>;

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function parseJsonArray(raw: FormDataEntryValue | null): any[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const group = groups.get(k);
    if (group) group.push(row);
    else groups.set(k, [row]);
  }
  return groups;
}

export function countByStatus(rows: { status: string }[]) {
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  return counts;
}

// <input type="datetime-local"> gửi lên giờ "trần" không kèm múi giờ
// ("2026-08-05T09:00"), Postgres timestamptz sẽ hiểu là UTC và người dùng
// thấy lệch +7. Gắn thẳng offset Việt Nam vào.
// ponytail: hardcode +07:00 vì cả app chỉ chạy ở VN — đổi thành offset lấy
// từ client nếu có chi nhánh khác múi giờ.
export function vnLocalToIso(raw: FormDataEntryValue | null): string | null {
  const value = String(raw ?? "").trim();
  return value ? `${value.length === 16 ? `${value}:00` : value}+07:00` : null;
}

// Chiều ngược lại: đổ giờ VN của một timestamptz vào
// <input type="datetime-local"> khi mở phiếu cũ ra sửa.
export function isoToVnLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16);
}

// Mã cũ, chỉ còn dùng làm phương án dự phòng — xem nextDocCode() bên dưới.
export function genDocCode(prefix: string): string {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  return `${prefix}-${date}-${Date.now() % 1000}-${Math.floor(Math.random() * 100)}`;
}

// Mã tăng dần thật (khách feedback: ID chỉ cần tăng dần, không cần ngày-tháng
// hay số ngẫu nhiên) — lấy qua RPC next_doc_code (một sequence Postgres mỗi
// bảng, xem 0032_sequential_doc_codes.sql). RPC chưa tồn tại nếu migration đó
// chưa được chạy tay (dự án không có quyền tự chạy migration) — rơi về
// genDocCode cũ trong lúc chờ, để tạo phiếu không bao giờ vỡ giữa lúc code đã
// deploy nhưng DB chưa migrate.
export async function nextDocCode(db: Db, prefix: string, seq: string): Promise<string> {
  const { data, error } = await db.rpc("next_doc_code", { p_prefix: prefix, p_seq: seq });
  return !error && data ? (data as string) : genDocCode(prefix);
}
