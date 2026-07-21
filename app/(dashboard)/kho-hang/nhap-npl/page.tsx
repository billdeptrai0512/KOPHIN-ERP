import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/dashboard/DataTable";
import { num, vnd, vndate } from "@/lib/format";
import { receiveMaterialLot } from "./actions";

export default async function Page() {
  const supabase = await createClient();
  const [materials, suppliers, lots] = await Promise.all([
    supabase.from("materials").select("id, name, unit").order("name"),
    supabase.from("suppliers").select("id, name").order("name"),
    supabase
      .from("material_lots")
      .select("*, materials(name, unit), suppliers(name)")
      .order("created_at", { ascending: false }),
  ]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <form
        action={receiveMaterialLot}
        className="grid grid-cols-2 items-end gap-2 rounded-xl border bg-card p-4 md:grid-cols-4 xl:grid-cols-7"
      >
        <select name="material_id" required className="h-9 rounded-md border bg-transparent px-3 text-sm">
          <option value="">— NPL * —</option>
          {(materials.data ?? []).map((m: any) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.unit})
            </option>
          ))}
        </select>
        <Input name="lot_code" placeholder="Mã lô * (VD: NPL-ROB-260721-01)" required />
        <select name="supplier_id" className="h-9 rounded-md border bg-transparent px-3 text-sm">
          <option value="">— Nhà cung cấp —</option>
          {(suppliers.data ?? []).map((s: any) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <Input name="quantity" type="number" step="0.001" placeholder="Số lượng *" required />
        <Input name="unit_cost" type="number" placeholder="Đơn giá nhập" />
        <Input name="received_at" type="date" defaultValue={today} />
        <Button type="submit">Nhập lô NPL</Button>
      </form>

      <DataTable
        headers={["Mã lô", "NPL", "NCC", "SL nhập", "SL còn", "Đơn giá", "Ngày nhập"]}
        rows={(lots.data ?? []).map((l: any) => [
          <Link key="c" href={`/kho-hang/truy-vet/npl-${l.id}`} className="font-medium text-primary hover:underline">
            {l.lot_code}
          </Link>,
          l.materials?.name ?? "—",
          l.suppliers?.name ?? "—",
          `${num(l.quantity_received)} ${l.materials?.unit ?? ""}`,
          `${num(l.quantity_remaining)} ${l.materials?.unit ?? ""}`,
          l.unit_cost ? vnd(l.unit_cost) : "—",
          vndate(l.received_at),
        ])}
        empty="Chưa có lô NPL nào"
      />
    </div>
  );
}
