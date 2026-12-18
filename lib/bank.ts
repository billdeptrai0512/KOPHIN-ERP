// Ngân hàng phổ biến theo mã BIN Napas — mã VietQR dùng BIN để nhận diện ngân
// hàng. ponytail: danh sách rút gọn; thiếu ngân hàng nào thì thêm một dòng.
export const BANKS = [
  { bin: "970436", name: "Vietcombank" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970405", name: "Agribank" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970422", name: "MB Bank" },
  { bin: "970416", name: "ACB" },
  { bin: "970432", name: "VPBank" },
  { bin: "970423", name: "TPBank" },
  { bin: "970403", name: "Sacombank" },
  { bin: "970441", name: "VIB" },
  { bin: "970443", name: "SHB" },
  { bin: "970437", name: "HDBank" },
  { bin: "970448", name: "OCB" },
  { bin: "970426", name: "MSB" },
  { bin: "970440", name: "SeABank" },
  { bin: "970431", name: "Eximbank" },
  { bin: "970449", name: "LPBank" },
  { bin: "970428", name: "Nam A Bank" },
  { bin: "970409", name: "Bac A Bank" },
] as const;

export const bankName = (bin?: string | null) => BANKS.find((b) => b.bin === bin)?.name;

export type BankSettings = {
  bank_bin: string | null;
  bank_account: string | null;
  bank_account_name: string | null;
};

// Ảnh mã VietQR (chuẩn Napas, app ngân hàng nào cũng quét được) từ dịch vụ
// miễn phí img.vietqr.io — khỏi thêm thư viện vẽ QR. null khi chưa cấu hình.
// ponytail: phụ thuộc dịch vụ ngoài; nếu cần chạy offline thì tự dựng chuỗi
// EMVCo + thư viện qrcode. Đuôi .svg: dịch vụ đã chuyển .png sang SVG bằng một
// lần chuyển hướng không có CORS, fetch từ trình duyệt bị chặn.
export function vietQrUrl(s: BankSettings | null, amount?: number, info?: string) {
  if (!s?.bank_bin || !s.bank_account) return null;
  const q = new URLSearchParams();
  if (amount && amount > 0) q.set("amount", String(Math.round(amount)));
  if (info) q.set("addInfo", info);
  if (s.bank_account_name) q.set("accountName", s.bank_account_name);
  return `https://img.vietqr.io/image/${s.bank_bin}-${s.bank_account}-compact2.svg?${q}`;
}
