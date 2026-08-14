import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { num, vnd, vndate } from "@/lib/format";
import { ArrowDown } from "lucide-react";

export default async function Page({ params }: { params: Promise<{ lotId: string }> }) {
  const { lotId } = await params;
  const supabase = await createClient();

  // "npl-{uuid}" = material lot trace (downstream), plain uuid = product lot trace (both directions)
  if (lotId.startsWith("npl-")) {
    return <MaterialLotTrace id={lotId.slice(4)} />;
  }

  const { data: lot } = await supabase
    .from("product_lots")
    .select("*, products(name, unit), production_orders(code)")
    .eq("id", lotId)
    .single();
  if (!lot) notFound();

  const [upstream, downstream] = await Promise.all([
    supabase.from("v_product_lot_upstream").select("*").eq("product_lot_id", lotId),
    supabase.from("v_product_lot_downstream").select("*").eq("product_lot_id", lotId),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <TraceCard title="⬆ Nguồn gốc — Lô NPL đầu vào" tone="upstream">
        <DataTable
          headers={["Lô NPL", "Nguyên liệu", "Nhà cung cấp", "SL tiêu thụ", "Ngày nhập"]}
          rows={(upstream.data ?? []).map((u: any) => [
            <Link key="c" href={`/kho-hang/truy-vet/npl-${u.material_lot_id}`} className="font-medium text-primary hover:underline">
              {u.material_lot_code}
            </Link>,
            u.material_name,
            u.supplier_name ?? "—",
            `${num(u.qty_consumed)} ${u.material_unit}`,
            vndate(u.received_at),
          ])}
          empty="Không có dữ liệu tiêu thụ NPL"
        />
      </TraceCard>

      <FlowArrow label={`Lệnh sản xuất ${lot.production_orders?.code ?? ""}`} />

      <div className="rounded-xl border-2 border-primary bg-primary/5 p-5 text-center">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Lô thành phẩm</p>
        <p className="mt-1 text-lg font-bold">{lot.lot_code}</p>
        <p className="text-sm text-muted-foreground">
          {lot.products?.name} · SX {num(lot.quantity_produced)} {lot.products?.unit} ·
          còn {num(lot.quantity_remaining)} {lot.products?.unit} · ngày {vndate(lot.produced_at)}
        </p>
      </div>

      <FlowArrow label="Bán hàng" />

      <TraceCard title="⬇ Phân phối — Đơn hàng & khách" tone="downstream">
        <DataTable
          headers={["Mã đơn", "Khách hàng", "SL", "Đơn giá", "Thành tiền", "Ngày"]}
          rows={(downstream.data ?? []).map((d: any) => [
            <Link key="c" href={`/don-hang?order=${d.order_id}`} className="font-medium text-primary hover:underline">
              {d.order_code}
            </Link>,
            d.customer_name,
            num(d.quantity),
            vnd(d.unit_price),
            vnd(d.line_total),
            vndate(d.order_date),
          ])}
          empty="Lô này chưa bán cho khách nào"
        />
      </TraceCard>
    </div>
  );
}

async function MaterialLotTrace({ id }: { id: string }) {
  const supabase = await createClient();
  const { data: lot } = await supabase
    .from("material_lots")
    .select("*, materials(name, unit), suppliers(name)")
    .eq("id", id)
    .single();
  if (!lot) notFound();

  // Downstream: which production orders consumed this lot → which product lots came out
  const { data: consumptions } = await supabase
    .from("production_order_consumptions")
    .select("qty_consumed, production_orders(id, code, status, product_lots(id, lot_code, quantity_produced))")
    .eq("material_lot_id", id);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="rounded-xl border-2 border-secondary bg-secondary/5 p-5 text-center">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Lô nguyên phụ liệu</p>
        <p className="mt-1 text-lg font-bold">{lot.lot_code}</p>
        <p className="text-sm text-muted-foreground">
          {lot.materials?.name} · NCC: {lot.suppliers?.name ?? "—"} ·
          nhập {num(lot.quantity_received)} {lot.materials?.unit} ngày {vndate(lot.received_at)}
        </p>
      </div>

      <FlowArrow label="Sản xuất" />

      <TraceCard title="⬇ Lô này đã dùng cho" tone="downstream">
        <DataTable
          headers={["Lệnh SX", "SL tiêu thụ", "Lô thành phẩm đầu ra"]}
          rows={(consumptions ?? []).map((c: any) => [
            c.production_orders?.code ?? "—",
            `${num(c.qty_consumed)} ${lot.materials?.unit}`,
            <span key="pl" className="space-x-2">
              {(c.production_orders?.product_lots ?? []).map((pl: any) => (
                <Link key={pl.id} href={`/kho-hang/truy-vet/${pl.id}`} className="font-medium text-primary hover:underline">
                  {pl.lot_code}
                </Link>
              ))}
            </span>,
          ])}
          empty="Lô này chưa được dùng trong sản xuất"
        />
      </TraceCard>
    </div>
  );
}

function TraceCard({
  title,
  tone,
  children,
}: {
  title: string;
  tone: "upstream" | "downstream";
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className={tone === "upstream" ? "font-semibold text-secondary" : "font-semibold text-primary"}>
        {title}
      </h3>
      {children}
    </section>
  );
}

function FlowArrow({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
      <ArrowDown className="h-4 w-4" />
      {label}
    </div>
  );
}
