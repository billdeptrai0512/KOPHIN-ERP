import { createClient } from "@/lib/supabase/server";

const PAYMENT_LABEL: Record<string, string> = { cash: "Tiền mặt", bank_transfer: "Chuyển khoản", cod: "COD" };

type Row = {
  product_variant_id?: string | null;
  quantity: number;
  unit_price: number;
  product_lots: { product_id: string; products: { name: string; unit: string } | null } | null;
};

// Dữ liệu hoá đơn — dùng chung cho trang in (/in/[id]), phiếu giao hàng và ảnh
// chia sẻ (/in/[id]/anh) để các bản luôn khớp nhau.
export async function getInvoice(id: string) {
  const supabase = await createClient();
  const { data: o } = await supabase
    .from("orders")
    // customers(*): thiếu cột nào thì chỉ thiếu đúng cột đó, không làm hỏng cả truy vấn.
    .select("*, customers(*), order_items(*, product_lots(product_id, products(name, unit)))")
    .eq("id", id)
    .maybeSingle();
  if (!o) return null;
  const { data: variants } = await supabase.from("product_variants").select("id, attribute_values");
  const attrs = new Map(
    (variants ?? []).map((v) => [
      v.id as string,
      Object.entries((v.attribute_values ?? {}) as Record<string, string>).map(([k, x]) => `${k}: ${x}`).join(", "),
    ])
  );
  const notes = new Map(
    ((o.line_notes ?? []) as { product_id: string; variant_id?: string; note: string }[]).map((n) => [`${n.product_id}:${n.variant_id ?? ""}`, n.note])
  );

  // Kho chia một dòng hàng ra nhiều lô — gộp lại cho đúng như lúc đặt.
  // ponytail: chưa áp cờ "che tên/ẩn khi in" của sản phẩm — thêm khi cần.
  const lines = new Map<string, { name: string; attributes: string; note: string; unit: string; quantity: number; price: number }>();
  for (const it of (o.order_items ?? []) as unknown as Row[]) {
    const lot = it.product_lots;
    const variant = it.product_variant_id ?? "";
    const key = `${lot?.product_id}:${variant}:${it.unit_price}`;
    const line = lines.get(key);
    if (line) line.quantity += Number(it.quantity);
    else
      lines.set(key, {
        name: lot?.products?.name ?? "—",
        attributes: attrs.get(variant) ?? "",
        note: notes.get(`${lot?.product_id}:${variant}`) ?? "",
        unit: lot?.products?.unit ?? "",
        quantity: Number(it.quantity),
        price: Number(it.unit_price),
      });
  }

  const customer = o.customers as unknown as { name: string; phone: string | null; cccd?: string | null; invoice_tax_code?: string | null } | null;
  const total = Number(o.total_amount);
  // Đơn "Đã thu tiền" coi như thu đủ dù chưa nhập tiền khách đưa / chuyển khoản.
  const remaining =
    o.status === "paid" || o.status === "received" ? 0 : Math.max(0, total - Number(o.cash_received) - Number(o.bank_transfer_amount));

  return {
    code: o.code as string,
    createdAt: o.created_at as string,
    expectedAt: (o.expected_delivery_at as string | null) ?? "",
    name: o.recipient_name || customer?.name || "Khách lẻ",
    phone: o.recipient_phone || customer?.phone || "",
    address: o.recipient_address ?? "",
    customerCode: customer?.cccd || customer?.invoice_tax_code || "",
    paymentMethod: PAYMENT_LABEL[o.payment_method ?? ""] ?? "COD",
    items: [...lines.values()],
    subtotal: Number(o.subtotal),
    shipping: Number(o.shipping_fee),
    surcharge: Number(o.surcharge),
    discount: Number(o.discount_amount),
    tax: Number(o.tax_amount),
    total,
    paid: total - remaining,
    remaining,
    note: (o.note_print as string | null) ?? "",
    shippingUnit: (o.shipping_unit as string | null) ?? "",
    trackingCode: (o.tracking_code as string | null) ?? "",
  };
}

export type Invoice = NonNullable<Awaited<ReturnType<typeof getInvoice>>>;

// Các dòng tiền theo mẫu khách gửi: đủ dòng kể cả bằng 0. `vatRate` là thuế suất
// đang cấu hình; chỉ ghi % khi số thuế của đơn khớp với nó (đơn cũ có thể khác).
export function invoiceTotals(inv: Invoice, vatRate: number): [string, number][] {
  const afterDiscount = inv.subtotal - inv.discount;
  const matches = [afterDiscount, afterDiscount + inv.shipping].some((base) => Math.abs((base * vatRate) / 100 - inv.tax) < 1);
  return [
    ["Tổng số tiền", inv.subtotal],
    ["Phí vận chuyển", inv.shipping],
    ...(inv.surcharge ? [["Phụ thu", inv.surcharge] as [string, number]] : []),
    ["Giảm giá", inv.discount],
    ["Sau giảm giá", afterDiscount],
    [inv.tax && matches ? `Tiền thuế GTGT (${vatRate}%)` : "Tiền thuế GTGT", inv.tax],
    ["Đã thanh toán", inv.paid],
  ];
}
