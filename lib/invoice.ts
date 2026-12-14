import { createClient } from "@/lib/supabase/server";

// Dữ liệu hoá đơn bán hàng — dùng chung cho trang in (/in/[id]) và ảnh chia sẻ
// (/in/[id]/anh) để hai bản luôn khớp nhau.
export async function getInvoice(id: string) {
  const supabase = await createClient();
  const { data: o } = await supabase
    .from("orders")
    .select(
      "code, created_at, recipient_name, recipient_phone, recipient_address, subtotal, discount_amount, shipping_fee, surcharge, tax_amount, total_amount, cash_received, bank_transfer_amount, note_print, customers(name, phone), order_items(quantity, unit_price, product_lots(products(name, unit)))"
    )
    .eq("id", id)
    .maybeSingle();
  if (!o) return null;

  const customer = o.customers as unknown as { name: string; phone: string | null } | null;
  // ponytail: chưa áp cờ "che tên/ẩn khi in" của sản phẩm — cột đó có thể chưa
  // có trên DB thật (join cột thiếu làm rỗng cả truy vấn); thêm khi đã chắc.
  const items = ((o.order_items ?? []) as unknown as {
    quantity: number;
    unit_price: number;
    product_lots: { products: { name: string; unit: string } | null } | null;
  }[]).map((it) => ({
    name: it.product_lots?.products?.name ?? "—",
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
    subtotal: Number(o.subtotal),
    discount: Number(o.discount_amount),
    extra: Number(o.shipping_fee) + Number(o.surcharge),
    tax: Number(o.tax_amount),
    total,
    remaining: Math.max(0, total - paid),
    note: (o.note_print as string | null) ?? "",
  };
}

export type Invoice = NonNullable<Awaited<ReturnType<typeof getInvoice>>>;
