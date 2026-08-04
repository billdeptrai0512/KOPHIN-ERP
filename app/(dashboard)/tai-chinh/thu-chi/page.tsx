import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatCard } from "@/components/dashboard/StatCard";
import { vnd, vndate } from "@/lib/format";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { recordPayment } from "./actions";

export default async function Page() {
  const supabase = await createClient();
  const [payments, customers, orders] = await Promise.all([
    supabase
      .from("payments")
      .select("*, customers(name), orders(code)")
      .order("paid_at", { ascending: false }),
    supabase.from("customers").select("id, name").order("name"),
    supabase.from("orders").select("id, code").order("created_at", { ascending: false }),
  ]);

  const thu = (payments.data ?? [])
    .filter((p) => p.direction === "thu")
    .reduce((s, p) => s + Number(p.amount), 0);
  const chi = (payments.data ?? [])
    .filter((p) => p.direction === "chi")
    .reduce((s, p) => s + Number(p.amount), 0);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Tổng thu"
          value={vnd(thu)}
          icon={<ArrowDownLeft className="h-5 w-5" />}
          iconClass="bg-secondary/10 text-secondary"
        />
        <StatCard
          label="Tổng chi"
          value={vnd(chi)}
          icon={<ArrowUpRight className="h-5 w-5" />}
          iconClass="bg-destructive/10 text-destructive"
        />
      </div>

      <form
        action={recordPayment}
        className="grid grid-cols-2 items-end gap-2 rounded-xl border bg-card p-4 md:grid-cols-4 xl:grid-cols-7"
      >
        <select name="direction" required className="h-9 rounded-md border bg-transparent px-3 text-sm">
          <option value="thu">Thu</option>
          <option value="chi">Chi</option>
        </select>
        <select name="customer_id" className="h-9 rounded-md border bg-transparent px-3 text-sm">
          <option value="">— Khách hàng —</option>
          {(customers.data ?? []).map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="order_id" className="h-9 rounded-md border bg-transparent px-3 text-sm">
          <option value="">— Đơn hàng —</option>
          {(orders.data ?? []).map((o: any) => (
            <option key={o.id} value={o.id}>
              {o.code}
            </option>
          ))}
        </select>
        <MoneyInput name="amount" />
        <select name="method" className="h-9 rounded-md border bg-transparent px-3 text-sm">
          <option value="cash">Tiền mặt</option>
          <option value="bank_transfer">Chuyển khoản</option>
        </select>
        <Input name="paid_at" type="date" defaultValue={today} />
        <Button type="submit">Ghi phiếu</Button>
      </form>

      <DataTable
        headers={["Loại", "Khách hàng", "Đơn", "Số tiền", "Hình thức", "Ngày", "Ghi chú"]}
        rows={(payments.data ?? []).map((p: any) => [
          p.direction === "thu" ? (
            <span key="d" className="font-medium text-secondary">Thu</span>
          ) : (
            <span key="d" className="font-medium text-destructive">Chi</span>
          ),
          p.customers?.name ?? "—",
          p.orders?.code ?? "—",
          vnd(p.amount),
          p.method === "cash" ? "Tiền mặt" : p.method === "bank_transfer" ? "Chuyển khoản" : "—",
          vndate(p.paid_at),
          p.note ?? "—",
        ])}
        empty="Chưa có phiếu thu chi"
      />
    </div>
  );
}
