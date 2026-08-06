import { createClient } from "@/lib/supabase/server";
import { buildStockByProduct } from "@/lib/product-picks";
import { buildCustomerPicks } from "@/lib/customer-picks";
import { OrderBuilder } from "./OrderBuilder";

export default async function Page() {
  const supabase = await createClient();

  const [products, lots, staff, customerRes, orderRes, userRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, code, name, unit, sale_price, allow_negative_stock")
      .eq("is_active", true)
      .order("name"),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase.from("v_staff").select("id, email").order("email"),
    supabase.from("customers").select("id, name, phone, email, address").order("name"),
    supabase.from("orders").select("customer_id, recipient_name, recipient_phone, recipient_address"),
    supabase.auth.getUser(),
  ]);

  const stockByProduct = buildStockByProduct(lots.data ?? []);

  const productsWithStock = (products.data ?? []).map((p) => ({
    ...p,
    stock: stockByProduct.get(p.id) ?? 0,
  }));

  return (
    <OrderBuilder
      products={productsWithStock}
      staff={staff.data ?? []}
      customers={buildCustomerPicks(customerRes.data ?? [], orderRes.data ?? [])}
      currentUserId={userRes.data.user?.id ?? ""}
    />
  );
}
