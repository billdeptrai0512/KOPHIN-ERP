import { createClient } from "@/lib/supabase/server";
import { customerLevels } from "@/lib/customer-picks";
import { CustomerForm } from "../CustomerForm";

export default async function Page() {
  const supabase = await createClient();
  const [staff, customers] = await Promise.all([
    supabase.from("v_staff").select("id, email").order("email"),
    supabase.from("customers").select("level"),
  ]);
  return <CustomerForm staff={staff.data ?? []} levels={customerLevels(customers.data ?? [])} />;
}
