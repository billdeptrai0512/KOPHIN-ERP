import { createClient } from "@/lib/supabase/server";
import { OrderBuilder } from "./OrderBuilder";

export default async function Page() {
  const supabase = await createClient();

  const [products, lots, staff, userRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, code, name, unit, sale_price, allow_negative_stock")
      .eq("is_active", true)
      .order("name"),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase.from("v_staff").select("id, email").order("email"),
    supabase.auth.getUser(),
  ]);

  const stockByProduct = new Map<string, number>();
  for (const lot of lots.data ?? []) {
    stockByProduct.set(
      lot.product_id,
      (stockByProduct.get(lot.product_id) ?? 0) + Number(lot.quantity_remaining)
    );
  }

  const productsWithStock = (products.data ?? []).map((p) => ({
    ...p,
    stock: stockByProduct.get(p.id) ?? 0,
  }));

  return (
    <OrderBuilder
      products={productsWithStock}
      staff={staff.data ?? []}
      currentUserId={userRes.data.user?.id ?? ""}
    />
  );
}
