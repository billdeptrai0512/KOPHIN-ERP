import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CustomerProfile } from "../CustomerDetail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [customer, staff] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("v_staff").select("id, email").order("email"),
  ]);
  if (!customer.data) notFound();
  return <CustomerProfile customer={customer.data} staff={staff.data ?? []} />;
}
