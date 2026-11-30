// Vòng đời phiếu nhập (thành phẩm lẫn NPL) dùng chung 1 bộ nhãn trạng thái —
// draft = "Mới", confirmed = "Đã nhập hàng" (lúc confirm mới sinh lô + ghi sổ
// kho); 'approved'/'partial' chưa có writer ở cả 2 domain, xem 0018/0019.
import type { StatusOption } from "@/components/dashboard/StatusSelect";

export const RECEIPT_STATUS_CLASS: Record<string, string> = {
  draft: "text-muted-foreground",
  approved: "text-primary",
  partial: "text-amber-600",
  confirmed: "text-secondary",
  cancelled: "text-destructive",
};

// Nút trạng thái đặc màu ngay trên dòng, như Pancake.
export const RECEIPT_STATUS_OPTIONS: StatusOption[] = [
  { slug: "draft", label: "Mới", cls: "bg-muted-foreground" },
  { slug: "approved", label: "Đã xác nhận", cls: "bg-primary" },
  { slug: "partial", label: "Nhập một phần", cls: "bg-amber-500" },
  { slug: "confirmed", label: "Đã nhập hàng", cls: "bg-secondary" },
  { slug: "cancelled", label: "Đã huỷ", cls: "bg-destructive" },
];

export const RECEIPT_KIND_LABEL: Record<string, string> = {
  phieu_chi: "Tạo phiếu chi",
  dieu_chinh: "Nhập điều chỉnh",
};

// Số liệu một phiếu nhập. "remainingMoney" = giá trị phần hàng chưa xuất khỏi
// kho theo đơn giá nhập của chính dòng đó (không gánh phí ship / chiết khấu).
export function receiptFigures(
  receipt: { shipping_fee?: number | string | null; discount?: number | string | null },
  lines: { quantity: number | string; unit_cost?: number | string | null; lot_code: string }[],
  remainingByLot: Map<string, number>
) {
  let qty = 0;
  let goods = 0;
  let remaining = 0;
  let remainingMoney = 0;
  for (const l of lines) {
    const left = remainingByLot.get(l.lot_code) ?? 0;
    qty += Number(l.quantity);
    goods += Number(l.quantity) * Number(l.unit_cost ?? 0);
    remaining += left;
    remainingMoney += left * Number(l.unit_cost ?? 0);
  }
  const money = goods + Number(receipt.shipping_fee ?? 0) - Number(receipt.discount ?? 0);
  return { qty, remaining, money, remainingMoney };
}

export const RECEIPT_STATUS_LABEL: Record<string, string> = {
  draft: "Mới",
  approved: "Đã xác nhận",
  partial: "Nhập một phần",
  confirmed: "Đã nhập hàng",
  cancelled: "Đã huỷ",
};
