// Vòng đời phiếu nhập (thành phẩm lẫn NPL) dùng chung 1 bộ nhãn trạng thái —
// draft = "Mới", confirmed = "Đã nhập hàng" (lúc confirm mới sinh lô + ghi sổ
// kho); 'approved'/'partial' chưa có writer ở cả 2 domain, xem 0018/0019.
export const RECEIPT_STATUS_LABEL: Record<string, string> = {
  draft: "Mới",
  approved: "Đã xác nhận",
  partial: "Nhập một phần",
  confirmed: "Đã nhập hàng",
  cancelled: "Đã huỷ",
};
