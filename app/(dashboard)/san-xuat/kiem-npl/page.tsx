import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { vntime } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { StocktakeFormDialog } from "./StocktakeFormDialog";

const STATUS_LABEL: Record<string, string> = {
  in_progress: "Đang kiểm hàng",
  completed: "Đã kiểm hàng",
  cancelled: "Đã huỷ",
};

// key rỗng = tab "Tất cả"
const TABS = [
  { key: "", label: "Tất cả" },
  { key: "in_progress", label: "Đang kiểm hàng" },
  { key: "completed", label: "Đã kiểm hàng" },
  { key: "cancelled", label: "Đã huỷ" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "" } = await searchParams;
  const supabase = await createClient();
  const [materials, variants, lots, stocktakes] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("name"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("material_lots").select("material_id, material_variant_id, quantity_remaining"),
    supabase.from("material_stocktakes").select("*").order("created_at", { ascending: false }),
  ]);

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? [], lots.data ?? []);

  // Lọc trong bộ nhớ: cần đếm cả 4 tab nên dù sao cũng phải tải hết phiếu.
  const allRows = stocktakes.data ?? [];
  const countByStatus = (s: string) =>
    s === "" ? allRows.length : allRows.filter((r: any) => r.status === s).length;
  const rows = status === "" ? allRows : allRows.filter((r: any) => r.status === status);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <StocktakeFormDialog pickItems={pickItems} />
      </div>

      <div className="flex gap-1 overflow-x-auto whitespace-nowrap">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key ? `/san-xuat/kiem-npl?status=${t.key}` : "/san-xuat/kiem-npl"}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              status === t.key ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
            <span className="rounded bg-muted-foreground/15 px-1.5 text-xs">{countByStatus(t.key)}</span>
          </Link>
        ))}
      </div>

      <DataTable
        headers={[
          "Mã phiếu",
          "Người lập phiếu",
          "Ghi chú",
          "Kho kiểm hàng",
          "Tạo lúc",
          "Kiểm hàng lúc",
          "Cập nhật cuối",
          "Trạng thái",
        ]}
        rows={rows.map((s: any) => [
          <span key="c" className="font-medium text-primary">
            {s.code}
          </span>,
          s.created_by ?? "—",
          s.note || "—",
          "Kho nguyên liệu",
          vntime(s.created_at),
          vntime(s.checked_at),
          vntime(s.updated_at),
          <Badge key="s" variant="outline" className={s.status === "completed" ? "text-secondary" : "text-muted-foreground"}>
            {STATUS_LABEL[s.status] ?? s.status}
          </Badge>,
        ])}
        empty="Chưa có phiếu kiểm NPL nào"
      />
    </div>
  );
}
