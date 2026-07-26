import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { vndate } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { IssueFormDialog } from "./IssueFormDialog";

const STATUS_LABEL: Record<string, string> = { draft: "Nháp", confirmed: "Đã xác nhận" };

export default async function Page() {
  const supabase = await createClient();
  const [materials, variants, suppliers, lots, issues] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("name"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("suppliers").select("id, name").eq("type", "npl").order("name"),
    supabase.from("material_lots").select("material_id, material_variant_id, quantity_remaining"),
    supabase
      .from("material_issues")
      .select("*, suppliers(name), material_issue_lines(quantity)")
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? [], lots.data ?? []);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <IssueFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems} />
      </div>

      <DataTable
        headers={["Mã phiếu", "Nhà cung cấp", "Trạng thái", "SL dòng", "Tổng số lượng", "Ngày tạo"]}
        rows={(issues.data ?? []).map((i: any) => {
          const lines = i.material_issue_lines ?? [];
          const totalQty = lines.reduce((s: number, l: any) => s + Number(l.quantity), 0);
          return [
            <Link key="c" href="/san-xuat/xuat-npl" className="font-medium text-primary hover:underline">
              {i.code}
            </Link>,
            i.suppliers?.name ?? "—",
            <Badge key="s" variant="outline" className={i.status === "confirmed" ? "text-secondary" : "text-muted-foreground"}>
              {STATUS_LABEL[i.status] ?? i.status}
            </Badge>,
            String(lines.length),
            String(totalQty),
            vndate(i.created_at),
          ];
        })}
        empty="Chưa có phiếu xuất NPL nào"
      />
    </div>
  );
}
