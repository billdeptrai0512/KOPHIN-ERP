import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/supabase/staff";
import { variantLabel } from "@/lib/product-picks";
import { buildCustomerPicks } from "@/lib/customer-picks";
import { getShippingUnits, getVat } from "@/lib/settings";

// Dữ liệu cho OrderForm, dùng chung giữa tạo đơn (/ban-hang) và sửa đơn (/don-hang/[id]).
export async function getOrderFormData() {
  const supabase = await createClient();
  const [products, variants, lots, staff, customers, orders, shippingUnits, vat] = await Promise.all([
    supabase
      .from("products")
      .select("id, code, name, unit, sale_price, allow_negative_stock, image_url")
      .eq("is_active", true)
      .order("name"),
    supabase.from("product_variants").select("*").order("code"),
    supabase.from("product_lots").select("product_id, product_variant_id, quantity_remaining"),
    getStaff(supabase),
    // Cả bộ cột khách + status/tiền/ngày của đơn: thẻ khách trong form vừa mở
    // được modal hồ sơ vừa hiện "Tổng / Thành công / Lần mua cuối".
    supabase.from("customers").select("*").order("name"),
    supabase
      .from("orders")
      .select("customer_id, recipient_name, recipient_phone, recipient_address, status, total_amount, order_date"),
    getShippingUnits(),
    getVat(),
  ]);
  // Tồn của một mẫu = lô của mẫu đó + lô chưa gắn mẫu (bán cho mẫu nào cũng được, xem 0047).
  const stockOf = (productId: string, variantId: string | null) =>
    (lots.data ?? [])
      .filter((l) => l.product_id === productId && (!variantId || !l.product_variant_id || l.product_variant_id === variantId))
      .reduce((sum, l) => sum + Number(l.quantity_remaining), 0);

  return {
    // Mỗi mẫu mã một dòng; sản phẩm chỉ có 1 mẫu không thuộc tính thì để nguyên.
    products: (products.data ?? []).flatMap((p) => {
      const own = (variants.data ?? []).filter((v) => v.product_id === p.id);
      if (!own.length || (own.length === 1 && !variantLabel(own[0]))) {
        return [{ ...p, variant_id: null as string | null, stock: stockOf(p.id, null) }];
      }
      return own.map((v) => ({
        ...p,
        variant_id: v.id as string | null,
        code: v.code,
        name: `${p.name} - ${variantLabel(v) || v.code}`,
        title: p.name,
        attributes: Object.entries((v.attribute_values ?? {}) as Record<string, string>).map(([k, x]) => `${k}: ${x}`).join(", "),
        image_url: v.image_url ?? p.image_url,
        sale_price: v.sale_price ?? p.sale_price,
        stock: stockOf(p.id, v.id),
      }));
    }),
    staff,
    shippingUnits,
    vat,
    customers: buildCustomerPicks(customers.data ?? [], orders.data ?? []),
  };
}
