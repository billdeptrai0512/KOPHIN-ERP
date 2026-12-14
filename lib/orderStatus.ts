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

export const SHIPPING_LABEL: Record<string, string> = {
  ghn: "GHN",
  ghtk: "GHTK",
  viettelpost: "Viettel Post",
  self: "Tự giao",
};
