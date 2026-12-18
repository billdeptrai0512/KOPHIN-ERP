import type { OrderStatusSlug } from "@/lib/orderStatus";
import type { CustomerPick } from "@/lib/customer-picks";

// Sản phẩm/nhân viên đúng shape mà form bán hàng cần — dùng chung cho
// OrderBuilder (tạo đơn), OrderForm và don-hang/[id] (sửa đơn) để 3 chỗ khỏi
// khai báo lệch nhau.
export type OrderProduct = {
  id: string;
  variant_id?: string | null;
  code: string;
  name: string;
  // Chỉ để vẽ dòng trong ô tìm: tên sản phẩm trần và "Trọng lượng: 1kg, Dạng hạt: ...".
  title?: string;
  attributes?: string;
  unit: string;
  sale_price: number | null;
  allow_negative_stock: boolean;
  stock: number;
  image_url?: string | null;
};

// Một dòng chọn được = sản phẩm + mẫu mã.
export const lineKey = (productId: string, variantId?: string | null) => `${productId}:${variantId ?? ""}`;

export type StaffOption = { id: string; email: string | null };

export type CartLine = {
  product_id: string;
  variant_id?: string | null;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  // Ghi chú theo sản phẩm (xay thô, rang đậm...) — lưu ở orders.line_notes (0039).
  note?: string;
};

export type Draft = {
  key: string;
  createdAt: string;
  lines: CartLine[];

  freeShipping: boolean;
  chargeReturnFeeOnly: boolean;
  applyTax: boolean;
  discountAmount: number;
  shippingFee: number;
  surcharge: number;

  cashReceived: number;
  bankTransferAmount: number;
  paymentMethod: string;

  noteInvoice: string;
  noteInternal: string;
  notePrint: string;

  assignedStaffId: string;
  careStaffId: string;
  tags: string[];

  // customerId != "" nghĩa là đã chọn khách có sẵn (không phải gõ tay tên
  // trùng) — RPC ưu tiên id này thay vì dò theo SĐT, xem 0024.
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;

  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  expectedDeliveryAt: string;
  handoverDeadlineAt: string;

  shippingUnit: string;
  trackingCode: string;
  carrierFee: number;
};

// customer: nút "Tạo đơn" trong modal hồ sơ khách mở /ban-hang?customer=<id>,
// tab đơn đầu tiên điền sẵn khách đó thay vì bắt gõ lại tên.
export function emptyDraft(
  defaultStaffId: string,
  customer?: Pick<CustomerPick, "id" | "name" | "phone" | "email" | "address">,
  shippingUnit = "Tự giao"
): Draft {
  return {
    key: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    lines: [],
    freeShipping: false,
    chargeReturnFeeOnly: false,
    applyTax: false,
    discountAmount: 0,
    shippingFee: 0,
    surcharge: 0,
    cashReceived: 0,
    bankTransferAmount: 0,
    paymentMethod: "cod",
    noteInvoice: "",
    noteInternal: "",
    notePrint: "",
    assignedStaffId: defaultStaffId,
    careStaffId: "",
    tags: [],
    customerId: customer?.id ?? "",
    customerName: customer?.name ?? "",
    customerPhone: customer?.phone ?? "",
    customerEmail: customer?.email ?? "",
    recipientName: customer?.name ?? "",
    recipientPhone: customer?.phone ?? "",
    recipientAddress: customer?.address ?? "",
    // Mặc định: ngày tạo đơn + 1 (giờ VN).
    expectedDeliveryAt: new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }),
    handoverDeadlineAt: "",
    shippingUnit,
    trackingCode: "",
    carrierFee: 0,
  };
}

export type SaveOrderPayload = Omit<Draft, "key" | "createdAt"> & {
  status: OrderStatusSlug;
  taxAmount: number;
};

// Dựng lại Draft từ đơn đã lưu để mở lại đúng form bán hàng lúc sửa đơn.
// order_items lưu theo *lô* (1 dòng khách đặt có thể trải nhiều lô do FIFO),
// nên phải gộp về (sản phẩm, đơn giá) mới ra đúng số dòng như lúc tạo đơn.
export function draftFromOrder(
  order: Record<string, any>,
  items: Record<string, any>[],
  products: OrderProduct[] = []
): Draft {
  const notes = new Map<string, string>(
    ((order.line_notes ?? []) as { product_id: string; variant_id?: string; note: string }[]).map((n) => [lineKey(n.product_id, n.variant_id), n.note])
  );
  const byKey = new Map<string, CartLine>();
  for (const it of items) {
    const productId = it.product_lots?.product_id;
    if (!productId) continue;
    const variantId: string | null = it.product_variant_id ?? null;
    const key = `${lineKey(productId, variantId)}|${it.unit_price}`;
    const line = byKey.get(key) ?? {
      product_id: productId,
      variant_id: variantId,
      product_name:
        products.find((p) => p.id === productId && p.variant_id === variantId)?.name ??
        it.product_lots?.products?.name ??
        "—",
      unit: it.product_lots?.products?.unit ?? "",
      quantity: 0,
      unit_price: Number(it.unit_price),
      note: notes.get(lineKey(productId, variantId)) ?? "",
    };
    line.quantity += Number(it.quantity);
    byKey.set(key, line);
  }

  return {
    key: order.id,
    createdAt: order.created_at,
    lines: [...byKey.values()],
    freeShipping: order.free_shipping ?? false,
    chargeReturnFeeOnly: order.charge_return_fee_only ?? false,
    applyTax: Number(order.tax_amount ?? 0) > 0,
    discountAmount: Number(order.discount_amount ?? 0),
    shippingFee: Number(order.shipping_fee ?? 0),
    surcharge: Number(order.surcharge ?? 0),
    cashReceived: Number(order.cash_received ?? 0),
    bankTransferAmount: Number(order.bank_transfer_amount ?? 0),
    paymentMethod: order.payment_method ?? "",
    noteInvoice: order.note_invoice ?? "",
    noteInternal: order.note_internal ?? "",
    notePrint: order.note_print ?? "",
    assignedStaffId: order.assigned_staff_id ?? "",
    careStaffId: order.care_staff_id ?? "",
    tags: order.tags ?? [],
    customerId: order.customer_id ?? "",
    customerName: order.customers?.name ?? "",
    customerPhone: order.customers?.phone ?? "",
    customerEmail: order.customers?.email ?? "",
    recipientName: order.recipient_name ?? "",
    recipientPhone: order.recipient_phone ?? "",
    recipientAddress: order.recipient_address ?? "",
    expectedDeliveryAt: order.expected_delivery_at ?? "",
    handoverDeadlineAt: order.handover_deadline_at ?? "",
    shippingUnit: order.shipping_unit ?? "",
    trackingCode: order.tracking_code ?? "",
    carrierFee: Number(order.carrier_fee ?? 0),
  };
}
