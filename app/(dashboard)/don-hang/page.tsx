import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { vnd, vndate } from "@/lib/format";

export default async function Page() {
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("*, customers(name)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button asChild>
          <Link href="/don-hang/moi">+ Tạo đơn hàng</Link>
        </Button>
      </div>
      <DataTable
        headers={["Mã đơn", "Khách hàng", "Tổng tiền", "Trạng thái", "Ngày đặt"]}
        rows={(orders ?? []).map((o: any) => [
          <Link key="c" href={`/don-hang/${o.id}`} className="font-medium text-primary hover:underline">
            {o.code}
          </Link>,
          o.customers?.name ?? "—",
          vnd(o.total_amount),
          <StatusBadge key="s" status={o.status} />,
          vndate(o.order_date),
        ])}
        empty="Chưa có đơn hàng"
      />
    </div>
  );
}
