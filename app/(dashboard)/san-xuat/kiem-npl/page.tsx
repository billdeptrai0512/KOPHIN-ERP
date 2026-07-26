import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { vndate } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { StocktakeFormDialog } from "./StocktakeFormDialog";

const STATUS_LABEL: Record<string, string> = { in_progress: "Đang kiểm", completed: "Hoàn thành" };

export default async function Page() {
  const supabase = await createClient();
  const [materials, variants, lots, stocktakes] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("name"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("material_lots").select("material_id, material_variant_id, quantity_remaining"),
    supabase
      .from("material_stocktakes")
      .select("*, material_stocktake_lines(id)")
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? [], lots.data ?? []);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <StocktakeFormDialog pickItems={pickItems} />
      </div>

      <DataTable
        headers={["Mã phiếu", "Trạng thái", "SL dòng", "Ghi chú", "Ngày tạo"]}
        rows={(stocktakes.data ?? []).map((s: any) => [
          <span key="c" className="font-medium text-primary">
            {s.code}
          </span>,
          <Badge key="s" variant="outline" className={s.status === "completed" ? "text-secondary" : "text-muted-foreground"}>
            {STATUS_LABEL[s.status] ?? s.status}
          </Badge>,
          String((s.material_stocktake_lines ?? []).length),
          s.note || "—",
          vndate(s.created_at),
        ])}
        empty="Chưa có phiếu kiểm NPL nào"
      />
    </div>
  );
}
