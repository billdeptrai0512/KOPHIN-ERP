export const ORDER_STATUSES = [
  { slug: "pending", label: "Chờ hàng" },
  { slug: "priority", label: "Ưu tiên xuất đơn" },
  { slug: "confirmed", label: "Xác nhận đơn hàng" },
  { slug: "packing", label: "Đang đóng hàng" },
  { slug: "awaiting_shipment", label: "Chờ chuyển hàng" },
  { slug: "shipped", label: "Gửi hàng đi" },
] as const;

export type OrderStatusSlug = (typeof ORDER_STATUSES)[number]["slug"] | "cancelled";
