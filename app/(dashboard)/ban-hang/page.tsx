import { getUser } from "@/lib/supabase/server";
import { getOrderFormData } from "./form-data";
import { OrderBuilder } from "./OrderBuilder";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string }>;
}) {
  const { customer: customerId = "" } = await searchParams;
  const [data, user] = await Promise.all([getOrderFormData(), getUser()]);

  return (
    <OrderBuilder
      {...data}
      currentUserId={user?.sub ?? ""}
      initialCustomer={data.customers.find((c) => c.id === customerId)}
    />
  );
}
