import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/lib/supabase/staff";
import { customerLevels } from "@/lib/customer-picks";
import { CustomerForm } from "../CustomerForm";

export default async function Page() {
  const supabase = await createClient();
  const [staff, customers] = await Promise.all([
    getStaff(supabase),
    supabase.from("customers").select("level"),
  ]);
  return <CustomerForm staff={staff} levels={customerLevels(customers.data ?? [])} />;
}
