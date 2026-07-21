import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/dashboard/DataTable";
import { vnd } from "@/lib/format";
import { createCustomer } from "./actions";

export default async function Page() {
  const supabase = await createClient();
  const { data: debts } = await supabase
    .from("v_customer_debt")
    .select("*")
    .order("debt_balance", { ascending: false });

  return (
    <div className="space-y-4">
      <form
        action={createCustomer}
        className="grid grid-cols-2 items-end gap-2 rounded-xl border bg-card p-4 md:grid-cols-4"
      >
        <Input name="name" placeholder="Tên khách hàng *" required />
        <Input name="phone" placeholder="Số điện thoại" />
        <Input name="address" placeholder="Địa chỉ" />
        <Button type="submit">Thêm khách hàng</Button>
      </form>

      <DataTable
        headers={["Khách hàng", "SĐT", "Tổng mua", "Đã trả", "Công nợ"]}
        rows={(debts ?? []).map((c: any) => [
          <Link key="n" href={`/khach-hang/${c.customer_id}`} className="font-medium text-primary hover:underline">
            {c.name}
          </Link>,
          c.phone ?? "—",
          vnd(c.total_ordered),
          vnd(c.total_paid),
          Number(c.debt_balance) > 0 ? (
            <span key="d" className="font-semibold text-accent">{vnd(c.debt_balance)}</span>
          ) : (
            vnd(c.debt_balance)
          ),
        ])}
        empty="Chưa có khách hàng"
      />
    </div>
  );
}
