export const ORDER_STATUSES = [
  { slug: "new", label: "Mới" },
  { slug: "pending", label: "Chờ hàng" },
  { slug: "priority", label: "Ưu tiên xuất đơn" },
  { slug: "confirmed", label: "Xác nhận đơn hàng" },
  { slug: "packing", label: "Đang đóng hàng" },
  { slug: "awaiting_shipment", label: "Chờ chuyển hàng" },
  { slug: "shipped", label: "Gửi hàng đi" },
  { slug: "paid", label: "Đã thu tiền" },
] as const;

export type OrderStatusSlug = (typeof ORDER_STATUSES)[number]["slug"] | "cancelled";

// Danh sách đầy đủ để render tab/pill lọc — dùng ở /don-hang và Tổng quan.
export const ALL_ORDER_STATUSES = [...ORDER_STATUSES, { slug: "cancelled", label: "Đã huỷ" }] as const;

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
  cancelled: "bg-[#f5222d]",
};

export const SHIPPING_LABEL: Record<string, string> = {
  ghn: "GHN",
  ghtk: "GHTK",
  viettelpost: "Viettel Post",
  self: "Tự giao",
};
