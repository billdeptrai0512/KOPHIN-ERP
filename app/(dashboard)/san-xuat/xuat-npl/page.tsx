import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { num, vnd, vntime } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { DocDetailDialog } from "@/components/dashboard/DocDetailDialog";
import { IssueFormDialog } from "./IssueFormDialog";

const ISSUE_LINE_HEADERS = [
  "Mã mẫu / Thuộc tính",
  "Nguyên phụ liệu",
  "Đơn vị",
  "Ghi chú",
  "Giá",
  "Số lượng xuất",
  "Thành tiền",
];

const STATUS_LABEL: Record<string, string> = {
  draft: "Mới",
  received: "Xưởng đã nhận",
  confirmed: "Hoàn thành",
  cancelled: "Đã huỷ",
};

const ISSUE_HEADERS = [
  "Mã phiếu",
  "Người tạo",
  "Kho",
  "Xưởng sản xuất",
  "Ghi chú",
  "Lệnh sản xuất",
  "Số lượng",
  "Tổng số tiền",
  "Tạo lúc",
  "Trạng thái",
];

// key rỗng = tab "Tất cả"
const TABS = [
  { key: "", label: "Tất cả" },
  { key: "draft", label: "Mới" },
  { key: "received", label: "Xưởng đã nhận" },
  { key: "confirmed", label: "Hoàn thành" },
  { key: "cancelled", label: "Đã huỷ" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "" } = await searchParams;
  const supabase = await createClient();
  const [materials, variants, suppliers, lots, issues] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("name"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("suppliers").select("id, name").eq("type", "npl").order("name"),
    // Thứ tự received_at phải khớp thứ tự trừ FIFO ở actions.ts để "Giá" trong
    // dialog đúng bằng lô sắp bị trừ.
    supabase
      .from("material_lots")
      .select("material_id, material_variant_id, quantity_remaining, unit_cost")
      .order("received_at", { ascending: true }),
    supabase
      .from("material_issues")
      .select(
        "*, suppliers(name), production_orders(code), material_issue_lines(quantity, unit_cost, note, materials(code, name, unit), material_variants(code))"
      )
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? [], lots.data ?? []);

  // Lọc trong bộ nhớ: cần đếm cả 5 tab nên dù sao cũng phải tải hết phiếu.
  const allIssues = issues.data ?? [];
  const counts: Record<string, number> = { "": allIssues.length };
  for (const i of allIssues) counts[i.status] = (counts[i.status] ?? 0) + 1;
  const countByStatus = (s: string) => counts[s] ?? 0;

  const issueQty = (i: any) =>
    (i.material_issue_lines ?? []).reduce((s: number, l: any) => s + Number(l.quantity), 0);
  const issueMoney = (i: any) =>
    (i.material_issue_lines ?? []).reduce(
      (s: number, l: any) => s + Number(l.quantity) * Number(l.unit_cost ?? 0),
      0
    ) + Number(i.shipping_fee ?? 0);

  const issueRows = (status === "" ? allIssues : allIssues.filter((i: any) => i.status === status)).map(
    (i: any) => ({ ...i, qty: issueQty(i), money: issueMoney(i) })
  );

  return (
    <div className="space-y-3">
      <div className="flex justify-end gap-2">
        <ExportButton
          filename="phieu-xuat-npl"
          headers={ISSUE_HEADERS}
          rows={issueRows.map((i: any) => [
            i.code,
            i.created_by ?? "",
            "Kho nguyên liệu",
            i.suppliers?.name ?? "",
            i.note ?? "",
            i.production_orders?.code ?? "",
            i.qty,
            i.money,
            vntime(i.created_at),
            STATUS_LABEL[i.status] ?? i.status,
          ])}
        />
        <IssueFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems} />
      </div>

      <div className="flex gap-1 overflow-x-auto whitespace-nowrap">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key ? `/san-xuat/xuat-npl?status=${t.key}` : "/san-xuat/xuat-npl"}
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
        headers={ISSUE_HEADERS}
        rowWrapper={(row, idx) => {
          const i: any = issueRows[idx];
          const docLines = i.material_issue_lines ?? [];
          return (
            <DocDetailDialog
              key={i.id}
              title="Thông tin chi tiết phiếu xuất"
              code={i.code}
              status={
                <Badge variant="outline" className={i.status === "confirmed" ? "text-secondary" : "text-muted-foreground"}>
                  {STATUS_LABEL[i.status] ?? i.status}
                </Badge>
              }
              info={[
                ["Kho chứa hàng:", "Kho nguyên liệu"],
                ["Xưởng sản xuất:", i.suppliers?.name],
                ["Lệnh sản xuất:", i.production_orders?.code],
                ["Người tạo:", i.created_by],
                ["Ngày xuất kho:", vntime(i.created_at)],
                ["Phí vận chuyển:", vnd(i.shipping_fee)],
                ["Ghi chú:", i.note],
              ]}
              headers={ISSUE_LINE_HEADERS}
              alignRight={[4, 5, 6]}
              rows={docLines.map((l: any) => [
                <span key="c" className="font-medium text-primary">
                  {l.material_variants?.code ?? l.materials?.code ?? "—"}
                </span>,
                l.materials?.name ?? "—",
                <span key="u" className="text-muted-foreground">
                  {l.materials?.unit ?? "—"}
                </span>,
                l.note || "—",
                vnd(l.unit_cost),
                num(l.quantity),
                <span key="t" className="font-medium">
                  {vnd(Number(l.quantity) * Number(l.unit_cost ?? 0))}
                </span>,
              ])}
              summary={
                <>
                  <span className="flex gap-4 text-muted-foreground">
                    <span>SL sản phẩm: {docLines.length}</span>
                    <span>Tổng số lượng xuất: {num(i.qty)}</span>
                  </span>
                  <span className="font-medium">Tổng tiền xuất: {vnd(i.money)}</span>
                </>
              }
            >
              {row}
            </DocDetailDialog>
          );
        }}
        rows={issueRows.map((i: any) => [
          <span key="c" className="font-medium text-primary">
            {i.code}
          </span>,
          i.created_by ?? "—",
          "Kho nguyên liệu",
          i.suppliers?.name ?? "—",
          i.note ?? "—",
          i.production_orders?.code ?? "—",
          num(i.qty),
          vnd(i.money),
          vntime(i.created_at),
          <Badge key="s" variant="outline" className={i.status === "confirmed" ? "text-secondary" : "text-muted-foreground"}>
            {STATUS_LABEL[i.status] ?? i.status}
          </Badge>,
        ])}
        empty="Chưa có phiếu xuất NPL nào"
      />
    </div>
  );
}
