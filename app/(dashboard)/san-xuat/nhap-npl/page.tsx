import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { vnd, vndate } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { ReceiptFormDialog } from "./ReceiptFormDialog";

const STATUS_LABEL: Record<string, string> = { draft: "Nháp", confirmed: "Đã xác nhận" };

export default async function Page() {
  const supabase = await createClient();
  const [materials, variants, suppliers, receipts] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("name"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("suppliers").select("id, name").eq("type", "npl").order("name"),
    supabase
      .from("material_receipts")
      .select("*, suppliers(name), material_receipt_lines(quantity, unit_cost)")
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? []);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ReceiptFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems} />
      </div>

      <DataTable
        headers={["Mã phiếu", "Nhà cung cấp", "Trạng thái", "SL dòng", "Tổng tiền", "Ngày tạo"]}
        rows={(receipts.data ?? []).map((r: any) => {
          const lines = r.material_receipt_lines ?? [];
          const total = lines.reduce((s: number, l: any) => s + Number(l.quantity) * Number(l.unit_cost ?? 0), 0);
          return [
            <Link key="c" href="/san-xuat/nhap-npl" className="font-medium text-primary hover:underline">
              {r.code}
            </Link>,
            r.suppliers?.name ?? "—",
            <Badge key="s" variant="outline" className={r.status === "confirmed" ? "text-secondary" : "text-muted-foreground"}>
              {STATUS_LABEL[r.status] ?? r.status}
            </Badge>,
            String(lines.length),
            vnd(total + Number(r.shipping_fee ?? 0) - Number(r.discount ?? 0)),
            vndate(r.created_at),
          ];
        })}
        empty="Chưa có phiếu nhập NPL nào"
      />
    </div>
  );
}
