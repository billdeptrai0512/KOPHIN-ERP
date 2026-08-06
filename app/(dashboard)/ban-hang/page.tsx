import { createClient } from "@/lib/supabase/server";
import { buildStockByProduct } from "@/lib/product-picks";
import { buildCustomerPicks } from "@/lib/customer-picks";
import { OrderBuilder } from "./OrderBuilder";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string }>;
}) {
  const { customer: customerId = "" } = await searchParams;
  const supabase = await createClient();

  const [products, lots, staff, customerRes, orderRes, userRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, code, name, unit, sale_price, allow_negative_stock")
      .eq("is_active", true)
      .order("name"),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase.from("v_staff").select("id, email").order("email"),
    // Cả bộ cột khách + status/tiền/ngày của đơn: thẻ khách trong form vừa mở
    // được modal hồ sơ vừa hiện "Tổng / Thành công / Lần mua cuối".
    supabase.from("customers").select("*").order("name"),
    supabase
      .from("orders")
      .select(
        "customer_id, recipient_name, recipient_phone, recipient_address, status, total_amount, order_date"
      ),
    supabase.auth.getUser(),
  ]);

  const stockByProduct = buildStockByProduct(lots.data ?? []);

  const productsWithStock = (products.data ?? []).map((p) => ({
    ...p,
    stock: stockByProduct.get(p.id) ?? 0,
  }));

  const customers = buildCustomerPicks(customerRes.data ?? [], orderRes.data ?? []);

  return (
    <OrderBuilder
      products={productsWithStock}
      staff={staff.data ?? []}
      customers={customers}
      currentUserId={userRes.data.user?.id ?? ""}
      initialCustomer={customers.find((c) => c.id === customerId)}
    />
  );
}
