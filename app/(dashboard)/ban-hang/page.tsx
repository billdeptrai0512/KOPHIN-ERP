import { createClient } from "@/lib/supabase/server";
import { OrderBuilder } from "./OrderBuilder";

export default async function Page() {
  const supabase = await createClient();

  const [products, staff, userRes] = await Promise.all([
    supabase.from("products").select("id, code, name, unit, sale_price").order("name"),
    supabase.from("v_staff").select("id, email").order("email"),
    supabase.auth.getUser(),
  ]);

  return (
    <OrderBuilder
      products={products.data ?? []}
      staff={staff.data ?? []}
      currentUserId={userRes.data.user?.id ?? ""}
    />
  );
}
