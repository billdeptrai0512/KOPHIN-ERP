import { DateFilter } from "@/components/dashboard/DateFilter";
import { dayParam, inDateRange, keepParams } from "@/lib/date-range";
import { RefreshCw, Tag, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { vnd, vntime, num } from "@/lib/format";
import { buildProductPicks } from "@/lib/product-picks";
import { CreateButton } from "@/components/dashboard/CreateButton";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { IssueFormDialog } from "./IssueFormDialog";
import { setProductIssueStatus } from "./actions";
import { statusOptionsFor } from "@/lib/doc-status";
import { countByStatus } from "@/lib/utils";
import { UtilityIcons } from "@/components/dashboard/UtilityIcons";

// ponytail: 'in_transit' ("Đang chuyển hàng") chưa có writer — xem 0019.
const STATUS_LABEL: Record<string, string> = {
  draft: "Mới",
  confirmed: "Hoàn thành",
  cancelled: "Đã huỷ",
  in_transit: "Đang chuyển hàng",
};
const STATUS_CLASS: Record<string, string> = {
  draft: "text-muted-foreground",
  confirmed: "text-secondary",
  cancelled: "text-destructive",
  in_transit: "text-amber-600",
};

// Nút trạng thái đặc màu ngay trên dòng, như Pancake. Chỉ hiện những trạng thái
// đi tới được: 'confirmed' phải chốt từ modal (mới trừ lô theo FIFO), phiếu đã
// xuất kho chỉ còn đường huỷ, phiếu đã huỷ thì hết đường.
const STATUS_OPTIONS: StatusOption[] = [
  { slug: "draft", label: "Mới", cls: "bg-muted-foreground" },
  { slug: "in_transit", label: "Đang chuyển hàng", cls: "bg-amber-500" },
  { slug: "confirmed", label: "Hoàn thành", cls: "bg-secondary" },
  { slug: "cancelled", label: "Đã huỷ", cls: "bg-destructive" },
];
// slug rỗng = tab "Tất cả"
const TABS = [
  { slug: "", label: "Tất cả" },
  { slug: "draft", label: "Mới" },
  { slug: "confirmed", label: "Hoàn thành" },
  { slug: "cancelled", label: "Đã huỷ" },
  { slug: "in_transit", label: "Đang chuyển hàng" },
] as const;

const UTILITY_ICONS = [RefreshCw, Tag, Filter];

const ISSUE_HEADERS = [
  "ID",
  "Người tạo",
  "Kho",
  "Ghi chú",
  "Thẻ",
  "Nhà cung cấp",
  "Chiết khấu",
  "Tổng số hàng",
  "Tổng số tiền",
  "Thời gian tạo",
  "Trạng thái",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; from?: string; to?: string }>;
}) {
  const { status: rawStatus = "", q = "", from: rawFrom, to: rawTo } = await searchParams;
  const from = dayParam(rawFrom), to = dayParam(rawTo);
  const statusFilter = TABS.some((t) => t.slug === rawStatus) ? rawStatus : ""; // ?status= lạ thì về Tất cả
  const term = q.trim().toLowerCase();
  const supabase = await createClient();

  const [products, suppliers, lots, issues] = await Promise.all([
    supabase.from("products").select("id, code, name, unit").order("name"),
    supabase.from("suppliers").select("id, name").eq("type", "san_pham").order("name"),
    supabase.from("product_lots").select("product_id, lot_code, quantity_remaining"),
    supabase
      .from("product_issues")
      // Kèm luôn dòng hàng để bấm vào dòng là mở được modal sửa.
      .select("*, suppliers(name), product_issue_lines(product_id, quantity, unit_price, note)")
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildProductPicks(products.data ?? [], lots.data ?? []);
  // Tìm theo mã phiếu hoặc ghi chú, áp trước khi đếm tab để số trên tab khớp
  // với bảng đang hiển thị.
  const all = (issues.data ?? []).filter(
    (i) => (!term || `${i.code} ${i.note ?? ""}`.toLowerCase().includes(term)) && inDateRange(i.created_at, from, to)
  );

  const issueQty = (i: (typeof all)[number]) =>
    (i.product_issue_lines ?? []).reduce((s: number, l) => s + Number(l.quantity), 0);
  const issueMoney = (i: (typeof all)[number]) =>
    (i.product_issue_lines ?? []).reduce(
      (s: number, l) => s + Number(l.quantity) * Number(l.unit_price ?? 0),
      0
    ) - Number(i.discount ?? 0);

  // Lọc trong bộ nhớ: cần đếm cả 5 tab nên dù sao cũng phải tải hết phiếu.
  const counts: Record<string, number> = { "": all.length, ...countByStatus(all) };
  const rows = (statusFilter === "" ? all : all.filter((i) => i.status === statusFilter)).map((i) => ({
    ...i,
    qty: issueQty(i),
    money: issueMoney(i),
  }));

  const totalQty = rows.reduce((s: number, i: any) => s + i.qty, 0);
  const totalMoney = rows.reduce((s: number, i: any) => s + i.money, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 max-md:-mx-3 max-md:-mt-3 max-md:border-b max-md:bg-card max-md:p-3 max-md:[&_form]:flex-1 max-md:[&_input]:h-11">
        <div className="flex items-center gap-3 max-md:contents">
          <div className="flex w-fit shrink-0 gap-1 rounded-lg bg-muted p-1 whitespace-nowrap max-md:hidden">
            <span className="rounded-md bg-card px-3 py-1.5 text-sm font-medium shadow-sm">Mặc định</span>
            <span className="px-3 py-1.5 text-sm text-muted-foreground/50">Xuất hàng ký gửi</span>
          </div>
          <SearchBox action="/kho-hang/xuat-hang" hidden={{ status: statusFilter, from, to }} defaultValue={q} />
        </div>
        <div className="flex gap-2 max-md:contents">
          <ExportButton
            className="max-md:order-3 max-md:h-10 max-md:grow max-md:basis-[calc(100%-3.5rem)]"
            filename="phieu-xuat-hang"
            headers={ISSUE_HEADERS}
            rows={rows.map((i) => [
              i.code,
              i.created_by ?? "",
              "Kho thành phẩm",
              i.note ?? "",
              (i.tags ?? []).join(", "),
              i.suppliers?.name ?? "",
              Number(i.discount ?? 0),
              i.qty,
              i.money,
              vntime(i.created_at),
              STATUS_LABEL[i.status] ?? i.status,
            ])}
          />
          <Button variant="outline" disabled className="max-md:hidden">
            Nhập
          </Button>
          <DateFilter path="/kho-hang/xuat-hang" params={keepParams({ q, status: statusFilter })} from={from} to={to} />
          <IssueFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems}>
            <CreateButton label="+ Tạo phiếu xuất hàng" />
          </IssueFormDialog>
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2 max-md:hidden">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">Xuất hàng</span>
        <UtilityIcons icons={UTILITY_ICONS} />
      </div>

      <FilterPills
        pills={TABS}
        active={statusFilter}
        href={(slug) => pillHref("/kho-hang/xuat-hang", "status", slug, keepParams({ q, from, to }))}
        count={(s) => counts[s] ?? 0}
      />

      <DataTable
        headers={ISSUE_HEADERS}
        rowWrapper={(row, i) => (
          <IssueFormDialog
            key={rows[i].id}
            suppliers={suppliers.data ?? []}
            pickItems={pickItems}
            doc={{ ...rows[i], lines: rows[i].product_issue_lines ?? [] }}
            status={
              <Badge variant="outline" className={STATUS_CLASS[rows[i].status] ?? "text-muted-foreground"}>
                {STATUS_LABEL[rows[i].status] ?? rows[i].status}
              </Badge>
            }
          >
            {row}
          </IssueFormDialog>
        )}
        rows={rows.map((i) => [
          <span key="c" className="font-medium text-primary">
            {i.code}
          </span>,
          i.created_by ?? "—",
          "Kho thành phẩm",
          i.note || "—",
          (i.tags ?? []).join(", ") || "—",
          i.suppliers?.name ?? "—",
          vnd(i.discount ?? 0),
          num(i.qty),
          vnd(i.money),
          vntime(i.created_at),
          <StatusSelect
            key="s"
            value={i.status}
            options={statusOptionsFor(STATUS_OPTIONS, i.status)}
            action={setProductIssueStatus.bind(null, i.id)}
            disabled={i.status === "cancelled"}
          />,
        ])}
        footer={["Tổng", "", "", "", "", "", "", num(totalQty), vnd(totalMoney), "", ""]}
        empty="Chưa có phiếu xuất hàng nào"
      />

      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm">
        <span>
          Tổng số hàng: <span className="font-medium text-secondary">{num(totalQty)}</span>
        </span>
        <span>
          Tổng số tiền: <span className="font-medium text-secondary">{vnd(totalMoney)}</span>
        </span>
      </div>
    </div>
  );
}
