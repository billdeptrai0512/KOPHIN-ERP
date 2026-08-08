import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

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

// ponytail: Date.now()%1000 + a random tail keeps same-millisecond concurrent
// submits from colliding often enough to matter at this app's scale; move to
// a DB sequence (see order_code_seq) if that ever isn't true.
export function genDocCode(prefix: string): string {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  return `${prefix}-${date}-${Date.now() % 1000}-${Math.floor(Math.random() * 100)}`;
}
