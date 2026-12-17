import { createClient } from "@/lib/supabase/server";
import { buildStockByProduct } from "@/lib/product-picks";
import { buildCustomerPicks } from "@/lib/customer-picks";
import { getShippingUnits, getVat } from "@/lib/settings";

// Dữ liệu cho OrderForm, dùng chung giữa tạo đơn (/ban-hang) và sửa đơn (/don-hang/[id]).
export async function getOrderFormData() {
  const supabase = await createClient();
  const [products, lots, staff, customers, orders, shippingUnits, vat] = await Promise.all([
    supabase
      .from("products")
      .select("id, code, name, unit, sale_price, allow_negative_stock, image_url")
      .eq("is_active", true)
      .order("name"),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase.from("v_staff").select("id, email").order("email"),
    // Cả bộ cột khách + status/tiền/ngày của đơn: thẻ khách trong form vừa mở
    // được modal hồ sơ vừa hiện "Tổng / Thành công / Lần mua cuối".
    supabase.from("customers").select("*").order("name"),
    supabase
      .from("orders")
      .select("customer_id, recipient_name, recipient_phone, recipient_address, status, total_amount, order_date"),
    getShippingUnits(),
    getVat(),
  ]);
  const stock = buildStockByProduct(lots.data ?? []);

  return {
    products: (products.data ?? []).map((p) => ({ ...p, stock: stock.get(p.id) ?? 0 })),
    staff: staff.data ?? [],
    shippingUnits,
    vat,
    customers: buildCustomerPicks(customers.data ?? [], orders.data ?? []),
  };
}
