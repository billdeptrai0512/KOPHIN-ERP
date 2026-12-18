import { createClient } from "@/lib/supabase/server";
import { variantLabel } from "@/lib/product-picks";

// Dữ liệu hoá đơn bán hàng — dùng chung cho trang in (/in/[id]) và ảnh chia sẻ
// (/in/[id]/anh) để hai bản luôn khớp nhau.
export async function getInvoice(id: string) {
  const supabase = await createClient();
  const { data: o } = await supabase
    .from("orders")
    .select(
      "code, status, created_at, recipient_name, recipient_phone, recipient_address, subtotal, discount_amount, shipping_fee, surcharge, tax_amount, total_amount, cash_received, bank_transfer_amount, note_print, shipping_unit, tracking_code, expected_delivery_at, customers(name, phone), order_items(*, product_lots(products(name, unit)))"
    )
    .eq("id", id)
    .maybeSingle();
  if (!o) return null;
  const { data: variants } = await supabase.from("product_variants").select("id, attribute_values");
  const labels = new Map((variants ?? []).map((v) => [v.id, variantLabel(v)]));

  const customer = o.customers as unknown as { name: string; phone: string | null } | null;
  // ponytail: chưa áp cờ "che tên/ẩn khi in" của sản phẩm — cột đó có thể chưa
  // có trên DB thật (join cột thiếu làm rỗng cả truy vấn); thêm khi đã chắc.
  const items = ((o.order_items ?? []) as unknown as {
    quantity: number;
    unit_price: number;
    product_variant_id?: string | null;
    product_lots: { products: { name: string; unit: string } | null } | null;
  }[]).map((it) => ({
    name: [it.product_lots?.products?.name ?? "—", labels.get(it.product_variant_id ?? "")].filter(Boolean).join(" - "),
    unit: it.product_lots?.products?.unit ?? "",
    quantity: Number(it.quantity),
    price: Number(it.unit_price),
  }));
  const total = Number(o.total_amount);
  const paid = Number(o.cash_received) + Number(o.bank_transfer_amount);

  return {
    code: o.code as string,
    createdAt: o.created_at as string,
    name: o.recipient_name || customer?.name || "Khách lẻ",
    phone: o.recipient_phone || customer?.phone || "",
    address: o.recipient_address ?? "",
    items,
    total,
    // Đơn "Đã thu tiền" coi như thu đủ dù chưa nhập tiền khách đưa / chuyển khoản.
    remaining: o.status === "paid" || o.status === "received" ? 0 : Math.max(0, total - paid),
    // Các dòng cộng/trừ trước "Tổng cộng" — dòng bằng 0 không in.
    totals: (
      [
        ["Tổng tiền hàng", Number(o.subtotal)],
        ["Giảm giá", -Number(o.discount_amount)],
        ["Phí vận chuyển + phụ thu", Number(o.shipping_fee) + Number(o.surcharge)],
        ["Thuế", Number(o.tax_amount)],
      ] as [string, number][]
    ).filter(([, v]) => v !== 0),
    note: (o.note_print as string | null) ?? "",
    shippingUnit: (o.shipping_unit as string | null) ?? "",
    trackingCode: (o.tracking_code as string | null) ?? "",
    expectedAt: (o.expected_delivery_at as string | null) ?? "",
  };
}

export type Invoice = NonNullable<Awaited<ReturnType<typeof getInvoice>>>;
