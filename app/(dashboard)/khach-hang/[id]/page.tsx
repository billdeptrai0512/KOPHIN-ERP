import { notFound } from "next/navigation";
import { getStaff } from "@/lib/supabase/staff";
import { createClient } from "@/lib/supabase/server";
import { CustomerProfile } from "../CustomerDetail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [customer, staff] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    getStaff(supabase),
  ]);
  if (!customer.data) notFound();
  return <CustomerProfile customer={customer.data} staff={staff} />;
}
