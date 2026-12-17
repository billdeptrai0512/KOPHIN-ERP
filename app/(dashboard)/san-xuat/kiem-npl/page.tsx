import { DateFilter } from "@/components/dashboard/DateFilter";
import { dayParam, inDateRange, keepParams } from "@/lib/date-range";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { num, vntime } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { DocDetailDialog } from "@/components/dashboard/DocDetailDialog";
import { StocktakeFormDialog } from "./StocktakeFormDialog";

const STOCKTAKE_LINE_HEADERS = [
  "Mã mẫu / Thuộc tính",
  "Nguyên phụ liệu",
  "Đơn vị",
  "Tồn hệ thống",
  "Số lượng thực tế",
  "Lệch",
  "Ghi chú",
];

const STATUS_LABEL: Record<string, string> = {
  in_progress: "Đang kiểm hàng",
  completed: "Đã kiểm hàng",
  cancelled: "Đã huỷ",
};

const STOCKTAKE_HEADERS = [
  "Mã phiếu",
  "Người lập phiếu",
  "Ghi chú",
  "Kho kiểm hàng",
  "Tạo lúc",
  "Kiểm hàng lúc",
  "Cập nhật cuối",
  "Trạng thái",
];

// key rỗng = tab "Tất cả"
const TABS = [
  { slug: "", label: "Tất cả" },
  { slug: "in_progress", label: "Đang kiểm hàng" },
  { slug: "completed", label: "Đã kiểm hàng" },
  { slug: "cancelled", label: "Đã huỷ" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; from?: string; to?: string }>;
}) {
  const { status: rawStatus = "", from: rawFrom, to: rawTo } = await searchParams;
  const from = dayParam(rawFrom), to = dayParam(rawTo);
  const status = TABS.some((t) => t.slug === rawStatus) ? rawStatus : ""; // ?status= lạ thì về Tất cả
  const supabase = await createClient();
  const [materials, variants, lots, stocktakes, attributes] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit, image_url").order("name"),
    supabase.from("material_variants").select("id, material_id, code, image_url"),
    supabase.from("material_lots").select("material_id, material_variant_id, quantity_remaining"),
    // Kèm luôn dòng kiểm cho modal chi tiết, khỏi thêm một query riêng.
    supabase
      .from("material_stocktakes")
      .select(
        "*, material_stocktake_lines(system_qty, counted_qty, note, materials(code, name, unit), material_variants(code))"
      )
      .order("created_at", { ascending: false }),
    supabase.from("material_attributes").select("material_id, name, value"),
  ]);

  // Thuộc tính gắn ở cấp NPL nên mọi mẫu mã của cùng NPL dùng chung chuỗi này.
  const attrByMaterial = new Map<string, string[]>();
  for (const a of attributes.data ?? []) {
    const arr = attrByMaterial.get(a.material_id) ?? [];
    arr.push(`${a.name}: ${a.value}`);
    attrByMaterial.set(a.material_id, arr);
  }

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? [], lots.data ?? []).map((p) => ({
    ...p,
    attributes: (attrByMaterial.get(p.material_id) ?? []).join(", "),
  }));

  // Lọc trong bộ nhớ: cần đếm cả 4 tab nên dù sao cũng phải tải hết phiếu.
  const allRows = (stocktakes.data ?? []).filter((r) => inDateRange(r.created_at, from, to));
  const counts: Record<string, number> = { "": allRows.length };
  for (const r of allRows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const countByStatus = (s: string) => counts[s] ?? 0;
  const rows = status === "" ? allRows : allRows.filter((r) => r.status === status);

  return (
    <div className="space-y-3">
      <div className="flex justify-end gap-2">
        <ExportButton
          className="max-md:h-10 max-md:flex-1"
          filename="phieu-kiem-npl"
          headers={STOCKTAKE_HEADERS}
          rows={rows.map((s) => [
            s.code,
            s.created_by ?? "",
            s.note ?? "",
            "Kho nguyên liệu",
            vntime(s.created_at),
            vntime(s.checked_at),
            vntime(s.updated_at),
            STATUS_LABEL[s.status] ?? s.status,
          ])}
        />
        <DateFilter path="/san-xuat/kiem-npl" params={keepParams({ status })} from={from} to={to} className="max-md:order-1" />
          <StocktakeFormDialog pickItems={pickItems} />
      </div>

      <FilterPills
        pills={TABS}
        active={status}
        href={(s) => pillHref("/san-xuat/kiem-npl", "status", s, keepParams({ from, to }))}
        count={(s) => countByStatus(s)}
      />

      <DataTable
        headers={STOCKTAKE_HEADERS}
        rowWrapper={(row, i) => {
          const s = rows[i];
          const docLines = s.material_stocktake_lines ?? [];
          return (
            <DocDetailDialog
              key={s.id}
              title="Thông tin chi tiết phiếu kiểm"
              code={s.code}
              status={
                <Badge variant="outline" className={s.status === "completed" ? "text-secondary" : "text-muted-foreground"}>
                  {STATUS_LABEL[s.status] ?? s.status}
                </Badge>
              }
              info={[
                ["Kho kiểm hàng:", "Kho nguyên liệu"],
                ["Người lập phiếu:", s.created_by],
                ["Tạo lúc:", vntime(s.created_at)],
                ["Kiểm hàng lúc:", s.checked_at ? vntime(s.checked_at) : null],
                ["Cập nhật cuối:", vntime(s.updated_at)],
                ["Ghi chú:", s.note],
              ]}
              headers={STOCKTAKE_LINE_HEADERS}
              alignRight={[3, 4, 5]}
              rows={docLines.map((l) => {
                // Dòng chưa kiểm (counted_qty null) thì chưa có lệch, không
                // phải lệch âm bằng cả tồn kho.
                const diff = l.counted_qty == null ? null : Number(l.counted_qty) - Number(l.system_qty ?? 0);
                return [
                  <span key="c" className="font-medium text-primary">
                    {l.material_variants?.code ?? l.materials?.code ?? "—"}
                  </span>,
                  l.materials?.name ?? "—",
                  <span key="u" className="text-muted-foreground">
                    {l.materials?.unit ?? "—"}
                  </span>,
                  num(l.system_qty),
                  l.counted_qty == null ? "—" : num(l.counted_qty),
                  diff == null ? (
                    "—"
                  ) : (
                    <span
                      key="d"
                      className={diff === 0 ? "text-muted-foreground" : diff > 0 ? "text-secondary" : "text-destructive"}
                    >
                      {diff > 0 ? "+" : ""}
                      {num(diff)}
                    </span>
                  ),
                  l.note || "—",
                ];
              })}
              summary={<span className="text-muted-foreground">SL sản phẩm: {docLines.length}</span>}
            >
              {row}
            </DocDetailDialog>
          );
        }}
        rows={rows.map((s) => [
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
