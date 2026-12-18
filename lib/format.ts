// Dựng formatter một lần: bảng và nút Xuất gọi hai hàm này cho từng ô.
const vndFormat = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const numFormat = new Intl.NumberFormat("vi-VN");

// SĐT lưu và so sánh không có khoảng trắng/dấu: "0987 654 321" và "0987654321" là một.
export const normPhone = (s: string) => s.replace(/[\s.\-()]/g, "");

export const vnd = (n: number | string | null | undefined) => vndFormat.format(Number(n ?? 0));

export const num = (n: number | string | null | undefined) => numFormat.format(Number(n ?? 0));

// timeZone cố định giờ VN: các trang render trên server (chạy UTC khi deploy)
// không thì lệch 7 tiếng. Ngày dạng "YYYY-MM-DD" là 0h UTC = 7h VN, vẫn đúng ngày.
const TZ = "Asia/Ho_Chi_Minh";

export const vndate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("vi-VN", { timeZone: TZ }) : "—";

export const vntime = (d: string | null | undefined) =>
  d
    ? new Date(d).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", timeZone: TZ })
    : "—";

export const vndatetime = (d: Date = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

// Số tiền bằng chữ trên hoá đơn: 2484000 → "Hai triệu bốn trăm tám mươi bốn nghìn đồng".
const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const UNITS = ["", " nghìn", " triệu", " tỷ", " nghìn tỷ"];

// `full`: không phải nhóm đầu thì đọc đủ cả hàng trăm ("không trăm lẻ năm").
function readGroup(n: number, full: boolean) {
  const h = Math.floor(n / 100);
  const t = Math.floor(n / 10) % 10;
  const u = n % 10;
  const out: string[] = [];
  if (h || full) out.push(DIGITS[h], "trăm");
  if (t > 1) out.push(DIGITS[t], "mươi");
  else if (t === 1) out.push("mười");
  else if (u && (h || full)) out.push("lẻ");
  if (u) out.push(u === 1 && t > 1 ? "mốt" : u === 5 && t > 0 ? "lăm" : DIGITS[u]);
  return out.join(" ");
}

export function vndWords(amount: number) {
  let n = Math.round(amount);
  const groups: number[] = [];
  for (; n > 0; n = Math.floor(n / 1000)) groups.push(n % 1000);
  const words = groups
    .map((g, i) => (g ? readGroup(g, i < groups.length - 1) + UNITS[i] : ""))
    .reverse()
    .filter(Boolean)
    .join(" ") || "không";
  return `${words[0].toUpperCase()}${words.slice(1)} đồng`;
}
