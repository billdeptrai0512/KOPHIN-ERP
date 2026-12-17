import { DateFilter } from "@/components/dashboard/DateFilter";
import { dayParam, inDateRange, keepParams } from "@/lib/date-range";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { num, vnd, vntime } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { RECEIPT_STATUS_LABEL as STATUS_LABEL } from "@/lib/receiptStatus";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { StatusSelect } from "@/components/dashboard/StatusSelect";
import { ReceiptFormDialog } from "./ReceiptFormDialog";
import { setMaterialReceiptStatus } from "./actions";
import { statusOptionsFor } from "@/lib/doc-status";
import { receiptFigures, RECEIPT_KIND_LABEL, RECEIPT_STATUS_OPTIONS } from "@/lib/receiptStatus";
import { ReceiptStatusBadge } from "@/components/dashboard/ReceiptStatusBadge";
import { countByStatus, groupBy } from "@/lib/utils";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";

const TABS = [
  { slug: "phieu", label: "Theo phiếu nhập" },
  { slug: "mau-ma", label: "Theo mẫu mã" },
] as const;

const RECEIPT_HEADERS = [
  "Mã phiếu",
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
  "Nguyên phụ liệu",
  "Thông tin chi tiết",
  "Kho",
  "Tổng số hàng",
  "Còn trong kho",
  "Giá nhập",
  "Tạo lúc",
  "Trạng thái",
];

// key rỗng = tab "Tất cả"
const STATUS_TABS = [
  { slug: "", label: "Tất cả" },
  { slug: "draft", label: "Mới" },
  { slug: "approved", label: "Đã xác nhận" },
  { slug: "partial", label: "Nhập một phần" },
  { slug: "confirmed", label: "Đã nhập hàng" },
  { slug: "cancelled", label: "Đã huỷ" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; status?: string; from?: string; to?: string }>;
}) {
  const { tab = "phieu", status: rawStatus = "", from: rawFrom, to: rawTo } = await searchParams;
  const from = dayParam(rawFrom), to = dayParam(rawTo);
  const status = STATUS_TABS.some((t) => t.slug === rawStatus) ? rawStatus : ""; // ?status= lạ thì về Tất cả
  const supabase = await createClient();
  const [materials, variants, suppliers, warehouses, receipts, lines, lots] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("name"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("suppliers").select("id, name").eq("type", "npl").order("name"),
    supabase.from("warehouses").select("id, name").order("name"),
    // Không join thẳng warehouses(name) vào đây — bảng warehouses là migration
    // mới (0030), nếu khách chưa chạy thì join tường minh vào 1 bảng chưa tồn
    // tại sẽ làm literally cả query rớt lỗi, trống trơn toàn bộ danh sách phiếu
    // nhập. Tra qua warehouseById ở dưới (đã tự fallback rỗng) thay vì join.
    supabase
      .from("material_receipts")
      .select("*, suppliers(name), material_receipt_lines(quantity, unit_cost, lot_code)")
      .order("created_at", { ascending: false }),
    supabase
      .from("material_receipt_lines")
      .select(
        "id, receipt_id, material_id, material_variant_id, lot_code, quantity, unit_cost, note, materials(code, name, unit), material_variants(code), material_receipts(code, status, created_at)"
      ),
    supabase.from("material_lots").select("lot_code, quantity_remaining"),
  ]);

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? []);
  const allReceipts = (receipts.data ?? []).filter((r) => inDateRange(r.created_at, from, to));
  const warehouseById = new Map((warehouses.data ?? []).map((w) => [w.id, w.name]));

  // Phiếu nháp chưa sinh lô nên không có dòng nào trong material_lots —
  // "Còn trong kho" của phiếu đó là 0, không phải thiếu dữ liệu.
  const remainingByLot = new Map(
    (lots.data ?? []).map((l) => [l.lot_code, Number(l.quantity_remaining)])
  );

  // Lọc trong bộ nhớ: cần đếm cả 6 tab nên dù sao cũng phải tải hết phiếu.
  const counts: Record<string, number> = { "": allReceipts.length, ...countByStatus(allReceipts) };
  const receiptRows = (status === "" ? allReceipts : allReceipts.filter((r) => r.status === status)).map((r) => ({
    ...r,
    ...receiptFigures(r, r.material_receipt_lines ?? [], remainingByLot),
  }));

  const totalQty = receiptRows.reduce((s: number, r: any) => s + r.qty, 0);
  const totalRemaining = receiptRows.reduce((s: number, r: any) => s + r.remaining, 0);
  const totalMoney = receiptRows.reduce((s: number, r: any) => s + r.money, 0);
  const totalRemainingMoney = receiptRows.reduce((s: number, r: any) => s + r.remainingMoney, 0);

  // Bấm vào dòng để mở modal chi tiết — gom sẵn dòng hàng theo từng phiếu.
  const linesByReceipt = groupBy<any>(lines.data ?? [], (l) => l.receipt_id);

  // Tab "Theo mẫu mã" cũng mở đúng phiếu chứa dòng đó, nên phải tra được phiếu
  // từ id — receiptRows đã lọc theo trạng thái nên không dùng lại được.
  const receiptById = new Map((allReceipts as any[]).map((r) => [r.id, r]));

  // Tab "Theo mẫu mã": mỗi dòng phiếu nhập là 1 dòng.
  const lineRows = (lines.data ?? [])
    .filter((l) => l.material_receipts && inDateRange(l.material_receipts.created_at, from, to))
    .sort((a: any, b: any) => (a.material_receipts.created_at < b.material_receipts.created_at ? 1 : -1));

  const statusHref = (s: string) =>
    pillHref("/san-xuat/nhap-npl", "status", s, { tab: "phieu", ...keepParams({ from, to }) });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 max-md:flex-wrap">
        <FilterPills variant="segmented" pills={TABS} active={tab} href={(key) => `/san-xuat/nhap-npl?${new URLSearchParams({ tab: key, ...keepParams({ from, to }) })}`} />
        <div className="ml-auto flex gap-2 max-md:w-full">
          {tab === "phieu" ? (
            <ExportButton
              className="max-md:h-10 max-md:flex-1"
              filename="phieu-nhap-npl"
              headers={RECEIPT_HEADERS}
              rows={receiptRows.map((r) => [
                r.code,
                r.created_by ?? "",
                warehouseById.get(r.warehouse_id ?? "") ?? "",
                r.note ?? "",
                r.suppliers?.name ?? "",
                "",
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
              className="max-md:h-10 max-md:flex-1"
              filename="nhap-npl-theo-mau-ma"
              headers={LINE_HEADERS}
              rows={lineRows.map((l) => [
                l.material_receipts.code,
                l.materials?.name ?? "",
                l.material_variants?.code ?? "",
                warehouseById.get(receiptById.get(l.receipt_id)?.warehouse_id) ?? "",
                Number(l.quantity),
                remainingByLot.get(l.lot_code) ?? 0,
                Number(l.unit_cost ?? 0),
                vntime(l.material_receipts.created_at),
                STATUS_LABEL[l.material_receipts.status] ?? l.material_receipts.status,
              ])}
            />
          )}
          <DateFilter path="/san-xuat/nhap-npl" params={keepParams({ tab, status })} from={from} to={to} className="max-md:order-1" />
          <ReceiptFormDialog suppliers={suppliers.data ?? []} warehouses={warehouses.data ?? []} pickItems={pickItems} />
        </div>
      </div>

      {tab === "phieu" && (
        <>
          <FilterPills
            pills={STATUS_TABS}
            active={status}
            href={statusHref}
            count={(s) => counts[s] ?? 0}
          />

          <DataTable
            headers={RECEIPT_HEADERS}
            rows={receiptRows.map((r) => [
              <span key="c" className="font-medium text-primary">
                {r.code}
              </span>,
              r.created_by ?? "—",
              warehouseById.get(r.warehouse_id ?? "") ?? "—",
              r.note || "—",
              r.suppliers?.name ?? "—",
              RECEIPT_KIND_LABEL[r.kind] ?? r.kind ?? "—",
              num(r.qty),
              num(r.remaining),
              vnd(r.money),
              vnd(r.shipping_fee),
              vntime(r.created_at),
              r.debt_status || "—",
              r.debt_code || "—",
              vntime(r.updated_at),
              <StatusSelect
                key="s"
                value={r.status}
                options={statusOptionsFor(RECEIPT_STATUS_OPTIONS, r.status)}
                action={setMaterialReceiptStatus.bind(null, r.id)}
                disabled={r.status === "cancelled"}
              />,
            ])}
            rowWrapper={(row, i) => (
              <ReceiptFormDialog
                key={receiptRows[i].id}
                suppliers={suppliers.data ?? []}
                warehouses={warehouses.data ?? []}
                pickItems={pickItems}
                doc={{ ...receiptRows[i], lines: linesByReceipt.get(receiptRows[i].id) ?? [] }}
                status={<ReceiptStatusBadge status={receiptRows[i].status} />}
              >
                {row}
              </ReceiptFormDialog>
            )}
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
            empty="Chưa có phiếu nhập NPL nào"
          />
        </>
      )}

      {tab === "mau-ma" && (
        <DataTable
          headers={LINE_HEADERS}
          rows={lineRows.map((l) => {
            const remaining = remainingByLot.get(l.lot_code);
            return [
              <span key="c" className="font-medium text-primary">
                {l.material_receipts.code}
              </span>,
              l.materials?.name ?? "—",
              l.material_variants?.code ?? "—",
              warehouseById.get(receiptById.get(l.receipt_id)?.warehouse_id) ?? "—",
              num(l.quantity),
              remaining == null ? "—" : num(remaining),
              vnd(l.unit_cost),
              vntime(l.material_receipts.created_at),
              <span key="s"><ReceiptStatusBadge status={l.material_receipts.status} /></span>,
            ];
          })}
          rowWrapper={(row, i) => {
            const r = receiptById.get(lineRows[i].receipt_id);
            if (!r) return row;
            return (
              <ReceiptFormDialog
                key={lineRows[i].id}
                suppliers={suppliers.data ?? []}
                warehouses={warehouses.data ?? []}
                pickItems={pickItems}
                doc={{ ...r, lines: linesByReceipt.get(r.id) ?? [] }}
                status={<ReceiptStatusBadge status={r.status} />}
              >
                {row}
              </ReceiptFormDialog>
            );
          }}
          footer={[
            "Tổng",
            "",
            "",
            "",
            num(lineRows.reduce((s: number, l) => s + Number(l.quantity), 0)),
            num(lineRows.reduce((s: number, l) => s + (remainingByLot.get(l.lot_code) ?? 0), 0)),
            "",
            "",
            "",
          ]}
          empty="Chưa có dòng nhập NPL nào"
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
