import Link from "next/link";
import { ActionForm } from "@/components/dashboard/ActionForm";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { DataTable } from "@/components/dashboard/DataTable";
import { num, vndate } from "@/lib/format";
import { completeProductionOrder } from "../actions";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: po } = await supabase
    .from("production_orders")
    .select("*, products(name, unit, code)")
    .eq("id", id)
    .single();
  if (!po) notFound();

  const [bom, consumptions, outputLots] = await Promise.all([
    supabase
      .from("boms")
      .select("qty_per_unit, material_id, materials(name, unit)")
      .eq("product_id", po.product_id),
    supabase
      .from("production_order_consumptions")
      .select("qty_consumed, material_lots(lot_code, materials(name, unit))")
      .eq("production_order_id", id),
    supabase.from("product_lots").select("*").eq("production_order_id", id),
  ]);

  // FIFO stock preview per BOM material
  const materialIds = (bom.data ?? []).map((b) => b.material_id);
  const { data: stockLots } = await supabase
    .from("material_lots")
    .select("material_id, lot_code, quantity_remaining, received_at")
    .in("material_id", materialIds.length ? materialIds : ["00000000-0000-0000-0000-000000000000"])
    .gt("quantity_remaining", 0)
    .order("received_at", { ascending: true });

  // Gắn mã lệnh để mỗi lệnh có một mã lô riêng (lot_code là duy nhất toàn bảng).
  const defaultLotCode = `TP-${po.products?.code ?? "SP"}-${po.code}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">{po.code}</h2>
        <StatusBadge status={po.status} />
        <span className="text-sm text-muted-foreground">
          {po.products?.name} — KH: {num(po.planned_qty)} {po.products?.unit}
        </span>
      </div>

      {po.status !== "completed" && po.status !== "cancelled" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <ActionForm
            action={completeProductionOrder}
            errorTitle="Không hoàn thành được lệnh"
            className="space-y-4 rounded-xl border bg-card p-6"
          >
            <h3 className="font-semibold">Hoàn thành lệnh sản xuất</h3>
            <input type="hidden" name="order_id" value={po.id} />
            <div className="space-y-1.5">
              <Label>Số lượng thực tế *</Label>
              <Input name="actual_qty" type="number" step="0.001" defaultValue={Number(po.planned_qty)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Mã lô thành phẩm *</Label>
              <Input name="lot_code" defaultValue={defaultLotCode} required />
            </div>
            <p className="text-xs text-muted-foreground">
              Hệ thống tự động trừ NPL theo định mức, ưu tiên lô nhập trước (FIFO).
            </p>
            <Button type="submit" className="w-full">
              Hoàn thành → tạo lô thành phẩm
            </Button>
          </ActionForm>

          <div className="rounded-xl border bg-card p-6 text-sm">
            <h3 className="mb-3 font-semibold">NPL cần theo định mức (cho {num(po.planned_qty)} {po.products?.unit})</h3>
            <ul className="space-y-2">
              {(bom.data ?? []).map((b: any, i: number) => {
                const required = Number(po.planned_qty) * Number(b.qty_per_unit);
                const available = (stockLots ?? [])
                  .filter((l) => l.material_id === b.material_id)
                  .reduce((s, l) => s + Number(l.quantity_remaining), 0);
                const ok = available >= required;
                return (
                  <li key={i} className="flex items-center justify-between">
                    <span>{b.materials?.name}</span>
                    <span className={ok ? "text-secondary" : "text-destructive"}>
                      cần {num(required)} / tồn {num(available)} {b.materials?.unit}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {(consumptions.data ?? []).length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">NPL đã tiêu thụ (truy vết ngược)</h3>
          <DataTable
            headers={["Lô NPL", "Nguyên liệu", "SL tiêu thụ"]}
            rows={(consumptions.data ?? []).map((c) => [
              c.material_lots?.lot_code ?? "—",
              c.material_lots?.materials?.name ?? "—",
              `${num(c.qty_consumed)} ${c.material_lots?.materials?.unit ?? ""}`,
            ])}
            empty=""
          />
        </section>
      )}

      {(outputLots.data ?? []).length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Lô thành phẩm đầu ra</h3>
          <DataTable
            headers={["Mã lô", "SL sản xuất", "SL còn lại", "Ngày SX", ""]}
            rows={(outputLots.data ?? []).map((l) => [
              l.lot_code,
              num(l.quantity_produced),
              num(l.quantity_remaining),
              vndate(l.produced_at),
              <Link key="t" href={`/kho-hang/truy-vet/${l.id}`} className="text-primary hover:underline">
                Truy vết →
              </Link>,
            ])}
            empty=""
          />
        </section>
      )}
    </div>
  );
}
