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
