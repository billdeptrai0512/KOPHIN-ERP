import { DateFilter } from "@/components/dashboard/DateFilter";
import { dayParam, inDateRange, keepParams } from "@/lib/date-range";
import Link from "next/link";
import { ViewTabs } from "@/components/layout/ViewTabs";
import { RefreshCw, Calendar, Tag, MapPin, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { vnd, vntime, num } from "@/lib/format";
import { buildProductPicks } from "@/lib/product-picks";
import { RECEIPT_STATUS_LABEL as STATUS_LABEL } from "@/lib/receiptStatus";
import { CreateButton } from "@/components/dashboard/CreateButton";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { StatusSelect } from "@/components/dashboard/StatusSelect";
import { ReceiptFormDialog } from "./ReceiptFormDialog";
import { setProductReceiptStatus } from "./actions";
import { statusOptionsFor } from "@/lib/doc-status";
import { receiptFigures, RECEIPT_KIND_LABEL, RECEIPT_STATUS_OPTIONS } from "@/lib/receiptStatus";
import { ReceiptStatusBadge } from "@/components/dashboard/ReceiptStatusBadge";
import { countByStatus, groupBy } from "@/lib/utils";
import { UtilityIcons } from "@/components/dashboard/UtilityIcons";

const VIEWS = [
  { key: "phieu", label: "Theo phiếu nhập" },
  { key: "mau-ma", label: "Theo mẫu mã" },
] as const;

// slug rỗng = tab "Tất cả"
const TABS = [
  { slug: "", label: "Tất cả" },
  { slug: "draft", label: "Mới" },
  { slug: "approved", label: "Đã xác nhận" },
  { slug: "partial", label: "Nhập một phần" },
  { slug: "confirmed", label: "Đã nhập hàng" },
  { slug: "cancelled", label: "Đã huỷ" },
] as const;

const UTILITY_ICONS = [RefreshCw, Calendar, Tag, MapPin, Filter];

const RECEIPT_HEADERS = [
  "ID",
  "Người tạo",
  "Kho",
  "Ghi chú",
  "Nhà cung cấp",
  "Hành động",
  "Tổng số hàng",
  "Còn trong kho",
  "Tổng số tiền",
  "Phí vận chuyển",
  "Tạo lúc",
  "Trạng thái công nợ",
  "Mã công nợ",
  "Cập nhật cuối",
  "Trạng thái",
];

const LINE_HEADERS = [
  "Phiếu nhập",
  "Sản phẩm",
  "Mã sản phẩm",
  "Mã mẫu mã",
  "Loại phiếu nhập",
  "Thông tin chi tiết",
  "Kho",
  "Tổng số hàng",
  "Còn trong kho",
  "Giá nhập",
  "Tạo lúc",
  "Trạng thái",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; status?: string; q?: string; from?: string; to?: string }>;
}) {
  const { view = "phieu", status: rawStatus = "", q = "", from: rawFrom, to: rawTo } = await searchParams;
  const from = dayParam(rawFrom), to = dayParam(rawTo);
  const statusFilter = TABS.some((t) => t.slug === rawStatus) ? rawStatus : ""; // ?status= lạ thì về Tất cả
  const term = q.trim().toLowerCase();
  const supabase = await createClient();

  const [products, suppliers, receipts, lines, lots] = await Promise.all([
    supabase.from("products").select("id, code, name, unit").order("name"),
    supabase.from("suppliers").select("id, name").eq("type", "san_pham").order("name"),
    supabase
      .from("product_receipts")
      .select("*, suppliers(name), product_receipt_lines(quantity, unit_cost, lot_code)")
      .order("created_at", { ascending: false }),
    supabase
      .from("product_receipt_lines")
      .select(
        "id, receipt_id, product_id, lot_code, quantity, unit_cost, note, products(code, name), product_receipts(code, kind, status, created_at)"
      ),
    supabase.from("product_lots").select("lot_code, quantity_remaining"),
  ]);

  const pickItems = buildProductPicks(products.data ?? []);
  // Tìm theo mã phiếu hoặc ghi chú, áp trước khi đếm tab để số trên tab khớp
  // với bảng đang hiển thị.
  const all = (receipts.data ?? []).filter(
    (r) => (!term || `${r.code} ${r.note ?? ""}`.toLowerCase().includes(term)) && inDateRange(r.created_at, from, to)
  );

  // Phiếu nháp chưa sinh lô nên không có dòng nào trong product_lots — "Còn
  // trong kho" của phiếu đó là 0, không phải thiếu dữ liệu.
  const remainingByLot = new Map(
    (lots.data ?? []).map((l) => [l.lot_code, Number(l.quantity_remaining)])
  );

  // Lọc trong bộ nhớ: cần đếm cả 6 tab nên dù sao cũng phải tải hết phiếu.
  const counts: Record<string, number> = { "": all.length, ...countByStatus(all) };
  const rows = (statusFilter === "" ? all : all.filter((r) => r.status === statusFilter)).map((r) => ({
    ...r,
    ...receiptFigures(r, r.product_receipt_lines ?? [], remainingByLot),
  }));

  const totalQty = rows.reduce((s: number, r: any) => s + r.qty, 0);
  const totalRemaining = rows.reduce((s: number, r: any) => s + r.remaining, 0);
  const totalMoney = rows.reduce((s: number, r: any) => s + r.money, 0);
  const totalRemainingMoney = rows.reduce((s: number, r: any) => s + r.remainingMoney, 0);

  // Bấm vào dòng để mở modal sửa — gom sẵn dòng hàng theo từng phiếu.
  const linesByReceipt = groupBy<any>(lines.data ?? [], (l) => l.receipt_id);
  // Tab "Theo mẫu mã" cũng mở đúng phiếu chứa dòng đó, nên phải tra được phiếu
  // từ id — `rows` đã lọc theo trạng thái nên không dùng lại được.
  const receiptById = new Map((all as any[]).map((r) => [r.id, r]));

  // Tab "Theo mẫu mã": mỗi dòng phiếu nhập là 1 dòng.
  const lineRows = (lines.data ?? [])
    .filter(
      (l) =>
        l.product_receipts &&
        inDateRange(l.product_receipts.created_at, from, to) &&
        (!term ||
          `${l.product_receipts.code} ${l.products?.name ?? ""} ${l.products?.code ?? ""}`
            .toLowerCase()
            .includes(term))
    )
    .sort((a: any, b: any) => (a.product_receipts.created_at < b.product_receipts.created_at ? 1 : -1));

  const statusHref = (s: string) =>
    pillHref("/kho-hang/nhap-hang", "status", s, { view: "phieu", ...keepParams({ q, from, to }) });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 max-md:-mx-3 max-md:-mt-3 max-md:border-b max-md:bg-card max-md:p-3 max-md:[&_form]:flex-1 max-md:[&_input]:h-11">
        <div className="flex items-center gap-3 max-md:contents">
          <ViewTabs tabs={VIEWS.map((v) => ({ ...v, href: `/kho-hang/nhap-hang?${new URLSearchParams({ view: v.key, ...(q ? { q } : {}) })}` }))} active={view} />
          <SearchBox action="/kho-hang/nhap-hang" hidden={{ view, status: statusFilter, from, to }} defaultValue={q} />
        </div>
        <div className="flex gap-2 max-md:contents">
          <Button variant="outline" disabled className="max-md:hidden">
            Tính giá vốn
          </Button>
          <Button variant="outline" disabled className="max-md:hidden">
            Vận hành
          </Button>
          {view === "phieu" ? (
            <ExportButton
              className="max-md:order-3 max-md:h-10 max-md:grow max-md:basis-[calc(100%-3.5rem)]"
              filename="phieu-nhap-hang"
              headers={RECEIPT_HEADERS}
              rows={rows.map((r) => [
                r.code,
                r.created_by ?? "",
                "Kho thành phẩm",
                r.note ?? "",
                r.suppliers?.name ?? "",
                RECEIPT_KIND_LABEL[r.kind] ?? r.kind,
                r.qty,
                r.remaining,
                r.money,
                Number(r.shipping_fee ?? 0),
                vntime(r.created_at),
                r.debt_status ?? "",
                r.debt_code ?? "",
                vntime(r.updated_at),
                STATUS_LABEL[r.status] ?? r.status,
              ])}
            />
          ) : (
            <ExportButton
              className="max-md:order-3 max-md:h-10 max-md:grow max-md:basis-[calc(100%-3.5rem)]"
              filename="nhap-hang-theo-mau-ma"
              headers={LINE_HEADERS}
              rows={lineRows.map((l) => [
                l.product_receipts.code,
                l.products?.name ?? "",
                l.products?.code ?? "",
                "",
                RECEIPT_KIND_LABEL[l.product_receipts.kind] ?? l.product_receipts.kind,
                l.note ?? "",
                "Kho thành phẩm",
                Number(l.quantity),
                remainingByLot.get(l.lot_code) ?? 0,
                Number(l.unit_cost ?? 0),
                vntime(l.product_receipts.created_at),
                STATUS_LABEL[l.product_receipts.status] ?? l.product_receipts.status,
              ])}
            />
          )}
          <Button variant="outline" disabled className="max-md:hidden">
            Nhập
          </Button>
          <DateFilter path="/kho-hang/nhap-hang" params={keepParams({ view, q, status: statusFilter })} from={from} to={to} />
          <ReceiptFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems}>
            <CreateButton label="+ Tạo phiếu nhập" />
          </ReceiptFormDialog>
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2 max-md:hidden">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">
          {VIEWS.find((v) => v.key === view)?.label}
        </span>
        <UtilityIcons icons={UTILITY_ICONS} />
      </div>

      {view === "phieu" && (
        <>
          <FilterPills
            pills={TABS}
            active={statusFilter}
            href={statusHref}
            count={(s) => counts[s] ?? 0}
          />

          <DataTable
            headers={RECEIPT_HEADERS}
            rowWrapper={(row, i) => (
              <ReceiptFormDialog
                key={rows[i].id}
                suppliers={suppliers.data ?? []}
                pickItems={pickItems}
                doc={{ ...rows[i], lines: linesByReceipt.get(rows[i].id) ?? [] }}
                status={<ReceiptStatusBadge status={rows[i].status} />}
              >
                {row}
              </ReceiptFormDialog>
            )}
            rows={rows.map((r) => [
              <span key="c" className="font-medium text-primary">
                {r.code}
              </span>,
              r.created_by ?? "—",
              "Kho thành phẩm",
              r.note || "—",
              r.suppliers?.name ?? "—",
              RECEIPT_KIND_LABEL[r.kind] ?? r.kind,
              num(r.qty),
              num(r.remaining),
              vnd(r.money),
              vnd(r.shipping_fee ?? 0),
              vntime(r.created_at),
              r.debt_status || "—",
              r.debt_code || "—",
              vntime(r.updated_at),
              <StatusSelect
                key="s"
                value={r.status}
                options={statusOptionsFor(RECEIPT_STATUS_OPTIONS, r.status)}
                action={setProductReceiptStatus.bind(null, r.id)}
                disabled={r.status === "cancelled"}
              />,
            ])}
            footer={[
              "Tổng",
              "",
              "",
              "",
              "",
              "",
              num(totalQty),
              num(totalRemaining),
              vnd(totalMoney),
              "",
              "",
              "",
              "",
              "",
              "",
            ]}
            empty="Chưa có phiếu nhập hàng nào"
          />
        </>
      )}

      {view === "mau-ma" && (
        <DataTable
          headers={LINE_HEADERS}
          rowWrapper={(row, i) => {
            const r = receiptById.get(lineRows[i].receipt_id);
            if (!r) return row;
            return (
              <ReceiptFormDialog
                key={lineRows[i].id}
                suppliers={suppliers.data ?? []}
                pickItems={pickItems}
                doc={{ ...r, lines: linesByReceipt.get(r.id) ?? [] }}
                status={<ReceiptStatusBadge status={r.status} />}
              >
                {row}
              </ReceiptFormDialog>
            );
          }}
          rows={lineRows.map((l) => {
            const remaining = remainingByLot.get(l.lot_code);
            return [
              <span key="c" className="font-medium text-primary">
                {l.product_receipts.code}
              </span>,
              l.products?.name ?? "—",
              l.products?.code ?? "—",
              // ponytail: product_receipt_lines chưa có product_variant_id —
              // xem lib/product-picks.ts, tồn kho thành phẩm không tách mẫu mã.
              "—",
              RECEIPT_KIND_LABEL[l.product_receipts.kind] ?? l.product_receipts.kind,
              l.note || "—",
              "Kho thành phẩm",
              num(l.quantity),
              remaining == null ? "—" : num(remaining),
              vnd(l.unit_cost ?? 0),
              vntime(l.product_receipts.created_at),
              <ReceiptStatusBadge key="s" status={l.product_receipts.status} />,
            ];
          })}
          footer={[
            "Tổng",
            "",
            "",
            "",
            "",
            "",
            "",
            num(lineRows.reduce((s: number, l) => s + Number(l.quantity), 0)),
            num(lineRows.reduce((s: number, l) => s + (remainingByLot.get(l.lot_code) ?? 0), 0)),
            "",
            "",
            "",
          ]}
          empty="Chưa có dòng nhập hàng nào"
        />
      )}

      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm">
        <span>
          Tổng tiền còn lại: <span className="font-medium text-secondary">{vnd(totalRemainingMoney)}</span>
        </span>
        <span>
          Tổng số hàng: <span className="font-medium text-secondary">{num(totalQty)}</span>
        </span>
        <span>
          Tổng tiền hàng: <span className="font-medium text-secondary">{vnd(totalMoney)}</span>
        </span>
      </div>
    </div>
  );
}
