import { RefreshCw, Calendar, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { vntime } from "@/lib/format";
import { buildProductPicks } from "@/lib/product-picks";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { StocktakeFormDialog } from "./StocktakeFormDialog";
import { setStocktakeStatus } from "./actions";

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
// Nút trạng thái đặc màu ngay trên dòng, như Pancake. Chỉ hiện những trạng thái
// đi tới được: 'completed' phải chốt từ modal (mới sinh lô điều chỉnh từ số đã
// đếm), phiếu đã chốt chỉ còn đường huỷ, phiếu đã huỷ thì hết đường.
const STATUS_OPTIONS: StatusOption[] = [
  { slug: "draft", label: "Đang tạo phiếu", cls: "bg-muted-foreground" },
  { slug: "in_progress", label: "Đang kiểm hàng", cls: "bg-amber-500" },
  { slug: "completed", label: "Đã kiểm hàng", cls: "bg-secondary" },
  { slug: "cancelled", label: "Đã huỷ", cls: "bg-destructive" },
];
const optionsFor = (status: string) =>
  status === "cancelled"
    ? STATUS_OPTIONS.filter((o) => o.slug === "cancelled")
    : status === "completed"
      ? STATUS_OPTIONS.filter((o) => o.slug === "completed" || o.slug === "cancelled")
      : STATUS_OPTIONS.filter((o) => o.slug !== "completed");

const TABS = [
  { slug: "all", label: "Tất cả" },
  { slug: "draft", label: "Đang tạo phiếu" },
  { slug: "in_progress", label: "Đang kiểm hàng" },
  { slug: "completed", label: "Đã kiểm hàng" },
  { slug: "cancelled", label: "Đã Huỷ" },
] as const;
const UTILITY_ICONS = [RefreshCw, Calendar, Filter];

const STOCKTAKE_HEADERS = [
  "ID",
  "Người lập phiếu",
  "Chú ý",
  "Kho kiểm hàng",
  "Tạo lúc",
  "Kiểm hàng lúc",
  "Cập nhật trạng thái",
  "Trạng thái",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status: statusFilter = "all", q = "" } = await searchParams;
  const supabase = await createClient();

  const [products, lots, suppliers, stocktakes] = await Promise.all([
    supabase
      .from("products")
      .select("id, code, name, unit, category, supplier_id, image_url")
      .order("name"),
    supabase.from("product_lots").select("product_id, lot_code, quantity_remaining"),
    supabase.from("suppliers").select("id, name").eq("type", "san_pham").order("name"),
    // Kèm luôn dòng hàng để bấm vào dòng là mở được modal sửa, khỏi round-trip.
    supabase
      .from("product_stocktakes")
      .select("*, product_stocktake_lines(product_id, counted_qty, note)")
      .order("created_at", { ascending: false }),
  ]);

  // Tìm theo mã phiếu hoặc ghi chú, áp trước khi đếm tab để số trên tab khớp
  // với bảng đang hiển thị.
  const term = q.trim().toLowerCase();
  const matchesQuery = (s: any) =>
    !term || `${s.code} ${s.note ?? ""}`.toLowerCase().includes(term);

  const pickItems = buildProductPicks(products.data ?? [], lots.data ?? []);
  // "Kiểm kho theo > Danh mục": danh mục là text tự do trên products (0004),
  // chưa có bảng danh mục riêng nên gom từ chính danh sách sản phẩm.
  const categories = [...new Set(pickItems.map((p) => p.category).filter(Boolean))].sort();
  const all = (stocktakes.data ?? []).filter(matchesQuery);

  const counts: Record<string, number> = { all: all.length, draft: 0, in_progress: 0, completed: 0, cancelled: 0 };
  for (const s of all) counts[s.status] = (counts[s.status] ?? 0) + 1;

  const rows = statusFilter === "all" ? all : all.filter((s: any) => s.status === statusFilter);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h1 className="shrink-0 text-lg font-semibold whitespace-nowrap">Kiểm kho</h1>
          <SearchBox
            action="/kho-hang/kiem-kho"
            hidden={{ status: statusFilter === "all" ? "" : statusFilter }}
            defaultValue={q}
          />
        </div>
        <div className="flex gap-2">
          <ExportButton
            filename="phieu-kiem-kho"
            headers={STOCKTAKE_HEADERS}
            rows={rows.map((s: any) => [
              s.code,
              s.created_by ?? "",
              s.note ?? "",
              "Kho thành phẩm",
              vntime(s.created_at),
              vntime(s.checked_at),
              vntime(s.updated_at),
              STATUS_LABEL[s.status] ?? s.status,
            ])}
          />
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <StocktakeFormDialog
            pickItems={pickItems}
            categories={categories}
            suppliers={suppliers.data ?? []}
          />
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

      <FilterPills
        pills={TABS}
        active={statusFilter}
        href={(slug) => pillHref("/kho-hang/kiem-kho", "status", slug, q ? { q } : {})}
        count={(slug) => counts[slug] ?? 0}
      />

      <DataTable
        headers={STOCKTAKE_HEADERS}
        rowWrapper={(row, i) => (
          <StocktakeFormDialog
            key={rows[i].id}
            pickItems={pickItems}
            categories={categories}
            suppliers={suppliers.data ?? []}
            doc={{ ...rows[i], lines: rows[i].product_stocktake_lines ?? [] }}
            status={
              <Badge variant="outline" className={STATUS_CLASS[rows[i].status] ?? "text-muted-foreground"}>
                {STATUS_LABEL[rows[i].status] ?? rows[i].status}
              </Badge>
            }
          >
            {row}
          </StocktakeFormDialog>
        )}
        rows={rows.map((s: any) => [
          <span key="c" className="font-medium text-primary">
            {s.code}
          </span>,
          s.created_by ?? "—",
          s.note || "—",
          "Kho thành phẩm",
          vntime(s.created_at),
          vntime(s.checked_at),
          vntime(s.updated_at),
          <StatusSelect
            key="s"
            value={s.status}
            options={optionsFor(s.status)}
            action={setStocktakeStatus.bind(null, s.id)}
            disabled={s.status === "cancelled"}
          />,
        ])}
        empty="Chưa có phiếu kiểm kho nào"
      />
    </div>
  );
}
