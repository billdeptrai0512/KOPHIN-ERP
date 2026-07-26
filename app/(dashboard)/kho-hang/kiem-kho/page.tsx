import Link from "next/link";
import { RefreshCw, Calendar, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { vndate } from "@/lib/format";
import { buildProductPicks } from "@/lib/product-picks";
import { StocktakeFormDialog } from "./StocktakeFormDialog";

const STATUS_LABEL: Record<string, string> = {
  draft: "Đang tạo phiếu",
  in_progress: "Đang kiểm hàng",
  completed: "Đã kiểm hàng",
  cancelled: "Đã huỷ",
};
const STATUS_CLASS: Record<string, string> = {
  draft: "text-muted-foreground",
  in_progress: "text-amber-600",
  completed: "text-secondary",
  cancelled: "text-destructive",
};
const TABS = [
  { slug: "all", label: "Tất cả" },
  { slug: "draft", label: "Đang tạo phiếu" },
  { slug: "in_progress", label: "Đang kiểm hàng" },
  { slug: "completed", label: "Đã kiểm hàng" },
  { slug: "cancelled", label: "Đã Huỷ" },
] as const;
const UTILITY_ICONS = [RefreshCw, Calendar, Filter];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: statusFilter = "all" } = await searchParams;
  const supabase = await createClient();

  const [products, lots, stocktakes] = await Promise.all([
    supabase.from("products").select("id, code, name, unit").order("name"),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase
      .from("product_stocktakes")
      .select("*, product_stocktake_lines(id)")
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildProductPicks(products.data ?? [], lots.data ?? []);
  const all = stocktakes.data ?? [];

  const counts: Record<string, number> = { all: all.length, draft: 0, in_progress: 0, completed: 0, cancelled: 0 };
  for (const s of all) counts[s.status] = (counts[s.status] ?? 0) + 1;

  const rows = statusFilter === "all" ? all : all.filter((s: any) => s.status === statusFilter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Kiểm kho</h1>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Xuất
          </Button>
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <StocktakeFormDialog pickItems={pickItems} />
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">Kiểm kho</span>
        <div className="flex gap-1 text-muted-foreground/50">
          {UTILITY_ICONS.map((Icon, i) => (
            <button key={i} type="button" disabled className="rounded p-1.5">
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.slug}
            href={t.slug === "all" ? "/kho-hang/kiem-kho" : `/kho-hang/kiem-kho?status=${t.slug}`}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              statusFilter === t.slug
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label} <span className="text-xs text-muted-foreground">{counts[t.slug] ?? 0}</span>
          </Link>
        ))}
      </div>

      <DataTable
        headers={["ID", "Người lập phiếu", "Chú ý", "Kho kiểm hàng", "Tạo lúc", "Kiểm hàng lúc", "Cập nhật trạng thái", "Trạng thái"]}
        rows={rows.map((s: any) => [
          <span key="c" className="font-medium text-primary">
            {s.code}
          </span>,
          "—",
          s.note || "—",
          "Kho hàng",
          vndate(s.created_at),
          s.checked_at ? vndate(s.checked_at) : "—",
          vndate(s.completed_at ?? s.created_at),
          <Badge key="s" variant="outline" className={STATUS_CLASS[s.status] ?? "text-muted-foreground"}>
            {STATUS_LABEL[s.status] ?? s.status}
          </Badge>,
        ])}
        empty="Chưa có phiếu kiểm kho nào"
      />
    </div>
  );
}
