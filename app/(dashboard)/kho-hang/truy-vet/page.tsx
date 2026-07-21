import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { num, vndate } from "@/lib/format";

export default async function Page() {
  const supabase = await createClient();
  const [productLots, materialLots] = await Promise.all([
    supabase
      .from("product_lots")
      .select("*, products(name, unit)")
      .order("produced_at", { ascending: false }),
    supabase
      .from("material_lots")
      .select("*, materials(name, unit), suppliers(name)")
      .order("received_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Chọn một lô để xem toàn bộ chuỗi truy vết: nguyên liệu nguồn → sản xuất → khách hàng.
      </p>

      <section className="space-y-2">
        <h3 className="font-semibold">Lô thành phẩm</h3>
        <DataTable
          headers={["Mã lô", "Sản phẩm", "SL sản xuất", "SL còn", "Ngày SX"]}
          rows={(productLots.data ?? []).map((l: any) => [
            <Link key="c" href={`/kho-hang/truy-vet/${l.id}`} className="font-medium text-primary hover:underline">
              {l.lot_code}
            </Link>,
            l.products?.name ?? "—",
            `${num(l.quantity_produced)} ${l.products?.unit ?? ""}`,
            `${num(l.quantity_remaining)} ${l.products?.unit ?? ""}`,
            vndate(l.produced_at),
          ])}
          empty="Chưa có lô thành phẩm"
        />
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Lô nguyên phụ liệu</h3>
        <DataTable
          headers={["Mã lô", "NPL", "NCC", "SL nhập", "SL còn", "Ngày nhập"]}
          rows={(materialLots.data ?? []).map((l: any) => [
            <Link key="c" href={`/kho-hang/truy-vet/npl-${l.id}`} className="font-medium text-primary hover:underline">
              {l.lot_code}
            </Link>,
            l.materials?.name ?? "—",
            l.suppliers?.name ?? "—",
            `${num(l.quantity_received)} ${l.materials?.unit ?? ""}`,
            `${num(l.quantity_remaining)} ${l.materials?.unit ?? ""}`,
            vndate(l.received_at),
          ])}
          empty="Chưa có lô NPL"
        />
      </section>
    </div>
  );
}
