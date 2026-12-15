export const ORDER_STATUSES = [
  { slug: "new", label: "Đơn mới" },
  { slug: "pending", label: "Chờ hàng" },
  { slug: "priority", label: "Ưu tiên xuất đơn" },
  { slug: "confirmed", label: "Đã xác nhận" },
  { slug: "packing", label: "Đang đóng hàng" },
  { slug: "awaiting_shipment", label: "Chờ chuyển hàng" },
  { slug: "shipped", label: "Đã gửi hàng" },
  { slug: "paid", label: "Đã thu tiền" },
  { slug: "received", label: "Đã nhận hàng" },
] as const;

export type OrderStatusSlug = (typeof ORDER_STATUSES)[number]["slug"] | "cancelled";

// Danh sách đầy đủ để render tab/pill lọc — dùng ở /don-hang và Tổng quan.
export const ALL_ORDER_STATUSES = [...ORDER_STATUSES, { slug: "cancelled", label: "Đã huỷ" }] as const;

// Đơn đã tới tay khách: tính là đơn thành công.
export const DONE_STATUSES = ["shipped", "paid", "received"];

// Màu nền đặc theo bảng màu khách duyệt (chữ trắng). "new"/"priority" không có
// trong bảng nên giữ màu cũ.
export const ORDER_STATUS_BG: Record<string, string> = {
  new: "bg-[#0e9594]",
  pending: "bg-[#b08d00]",
  priority: "bg-accent",
  confirmed: "bg-[#0a3db0]",
  packing: "bg-[#7a2fd1]",
  awaiting_shipment: "bg-[#e5218c]",
  shipped: "bg-[#f7891f]",
  paid: "bg-[#073d2e]",
  received: "bg-[#2f8f1f]",
  cancelled: "bg-[#f5222d]",
};

export const SHIPPING_LABEL: Record<string, string> = {
  ghn: "GHN",
  ghtk: "GHTK",
  viettelpost: "Viettel Post",
  self: "Tự giao",
};
