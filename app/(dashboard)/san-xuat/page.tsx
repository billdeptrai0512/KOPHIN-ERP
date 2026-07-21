import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { num, vndate } from "@/lib/format";

export default async function Page() {
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("production_orders")
    .select("*, products(name, unit)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button asChild>
          <Link href="/san-xuat/moi">+ Tạo lệnh sản xuất</Link>
        </Button>
      </div>
      <DataTable
        headers={["Mã lệnh", "Sản phẩm", "KH sản xuất", "Thực tế", "Trạng thái", "Ngày tạo"]}
        rows={(orders ?? []).map((o: any) => [
          <Link key="c" href={`/san-xuat/${o.id}`} className="font-medium text-primary hover:underline">
            {o.code}
          </Link>,
          o.products?.name ?? "—",
          `${num(o.planned_qty)} ${o.products?.unit ?? ""}`,
          o.actual_qty ? `${num(o.actual_qty)} ${o.products?.unit ?? ""}` : "—",
          <StatusBadge key="s" status={o.status} />,
          vndate(o.created_at),
        ])}
        empty="Chưa có lệnh sản xuất"
      />
    </div>
  );
}
