import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { num, vnd, vntime } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { RECEIPT_STATUS_LABEL as STATUS_LABEL } from "@/lib/receiptStatus";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { ReceiptFormDialog } from "./ReceiptFormDialog";
import { setMaterialReceiptStatus } from "./actions";

const STATUS_CLASS: Record<string, string> = {
  draft: "text-muted-foreground",
  approved: "text-primary",
  partial: "text-amber-600",
  confirmed: "text-secondary",
  cancelled: "text-destructive",
};

// Nút trạng thái đặc màu ngay trên dòng, như bên kho-hang/nhap-hang. Chỉ hiện
// những trạng thái đi tới được: 'confirmed' phải chốt từ modal (mới sinh lô),
// phiếu đã nhập kho chỉ còn đường huỷ, phiếu đã huỷ thì hết đường.
const STATUS_OPTIONS: StatusOption[] = [
  { slug: "draft", label: "Mới", cls: "bg-muted-foreground" },
  { slug: "approved", label: "Đã xác nhận", cls: "bg-primary" },
  { slug: "partial", label: "Nhập một phần", cls: "bg-amber-500" },
  { slug: "confirmed", label: "Đã nhập hàng", cls: "bg-secondary" },
  { slug: "cancelled", label: "Đã huỷ", cls: "bg-destructive" },
];
const optionsFor = (status: string) =>
  status === "cancelled"
    ? STATUS_OPTIONS.filter((o) => o.slug === "cancelled")
    : status === "confirmed"
      ? STATUS_OPTIONS.filter((o) => o.slug === "confirmed" || o.slug === "cancelled")
      : STATUS_OPTIONS.filter((o) => o.slug !== "confirmed");

// Badge tĩnh dùng ở cả 3 chỗ: cột trạng thái tab "Theo mẫu mã" và prop
// `status` truyền vào ReceiptFormDialog ở cả 2 tab.
function receiptStatusBadge(status: string) {
  return (
    <Badge variant="outline" className={STATUS_CLASS[status] ?? "text-muted-foreground"}>
      {STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

const RECEIPT_KIND_LABEL: Record<string, string> = {
  phieu_chi: "Tạo phiếu chi",
  dieu_chinh: "Nhập điều chỉnh",
};

const TABS = [
  { key: "phieu", label: "Theo phiếu nhập" },
  { key: "mau-ma", label: "Theo mẫu mã" },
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
  { key: "", label: "Tất cả" },
  { key: "draft", label: "Mới" },
  { key: "approved", label: "Đã xác nhận" },
  { key: "partial", label: "Nhập một phần" },
  { key: "confirmed", label: "Đã nhập hàng" },
  { key: "cancelled", label: "Đã huỷ" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; status?: string }>;
}) {
  const { tab = "phieu", status = "" } = await searchParams;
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
  const allReceipts = receipts.data ?? [];
  const warehouseById = new Map((warehouses.data ?? []).map((w: any) => [w.id, w.name]));

  // Phiếu nháp chưa sinh lô nên không có dòng nào trong material_lots —
  // "Còn trong kho" của phiếu đó là 0, không phải thiếu dữ liệu.
  const remainingByLot = new Map(
    (lots.data ?? []).map((l: any) => [l.lot_code, Number(l.quantity_remaining)])
  );

  const lineTotal = (r: any) =>
    (r.material_receipt_lines ?? []).reduce(
      (s: number, l: any) => s + Number(l.quantity) * Number(l.unit_cost ?? 0),
      0
    );
  const receiptQty = (r: any) =>
    (r.material_receipt_lines ?? []).reduce((s: number, l: any) => s + Number(l.quantity), 0);
  const receiptRemaining = (r: any) =>
    (r.material_receipt_lines ?? []).reduce(
      (s: number, l: any) => s + (remainingByLot.get(l.lot_code) ?? 0),
      0
    );
  const receiptMoney = (r: any) =>
    lineTotal(r) + Number(r.shipping_fee ?? 0) - Number(r.discount ?? 0);

  // Lọc trong bộ nhớ: cần đếm cả 6 tab nên dù sao cũng phải tải hết phiếu.
  const counts: Record<string, number> = { "": allReceipts.length };
  for (const r of allReceipts) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const countByStatus = (s: string) => counts[s] ?? 0;
  const receiptRows = (status === "" ? allReceipts : allReceipts.filter((r: any) => r.status === status)).map(
    (r: any) => ({ ...r, qty: receiptQty(r), remaining: receiptRemaining(r), money: receiptMoney(r) })
  );

  const totalQty = receiptRows.reduce((s: number, r: any) => s + r.qty, 0);
  const totalRemaining = receiptRows.reduce((s: number, r: any) => s + r.remaining, 0);
  const totalMoney = receiptRows.reduce((s: number, r: any) => s + r.money, 0);
  // "Tổng tiền còn lại" = giá trị phần hàng chưa xuất khỏi kho, tính theo đơn
  // giá nhập của chính dòng đó (không gánh phí vận chuyển / chiết khấu).
  const totalRemainingMoney = receiptRows.reduce(
    (s: number, r: any) =>
      s +
      (r.material_receipt_lines ?? []).reduce(
        (t: number, l: any) => t + (remainingByLot.get(l.lot_code) ?? 0) * Number(l.unit_cost ?? 0),
        0
      ),
    0
  );

  // Bấm vào dòng để mở modal chi tiết — gom sẵn dòng hàng theo từng phiếu.
  const linesByReceipt = new Map<string, any[]>();
  for (const l of lines.data ?? []) {
    const arr = linesByReceipt.get(l.receipt_id) ?? [];
    arr.push(l);
    linesByReceipt.set(l.receipt_id, arr);
  }

  // Tab "Theo mẫu mã" cũng mở đúng phiếu chứa dòng đó, nên phải tra được phiếu
  // từ id — receiptRows đã lọc theo trạng thái nên không dùng lại được.
  const receiptById = new Map((allReceipts as any[]).map((r) => [r.id, r]));

  // Tab "Theo mẫu mã": mỗi dòng phiếu nhập là 1 dòng.
  const lineRows = (lines.data ?? [])
    .filter((l: any) => l.material_receipts)
    .sort((a: any, b: any) => (a.material_receipts.created_at < b.material_receipts.created_at ? 1 : -1));

  const statusHref = (s: string) =>
    s ? `/san-xuat/nhap-npl?tab=phieu&status=${s}` : "/san-xuat/nhap-npl?tab=phieu";

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex w-fit shrink-0 gap-1 rounded-lg bg-muted p-1 whitespace-nowrap">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/san-xuat/nhap-npl?tab=${t.key}`}
              className={cn(
                "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                tab === t.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          {tab === "phieu" ? (
            <ExportButton
              filename="phieu-nhap-npl"
              headers={RECEIPT_HEADERS}
              rows={receiptRows.map((r: any) => [
                r.code,
                r.created_by ?? "",
                warehouseById.get(r.warehouse_id) ?? "",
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
              filename="nhap-npl-theo-mau-ma"
              headers={LINE_HEADERS}
              rows={lineRows.map((l: any) => [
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
          <ReceiptFormDialog suppliers={suppliers.data ?? []} warehouses={warehouses.data ?? []} pickItems={pickItems} />
        </div>
      </div>

      {tab === "phieu" && (
        <>
          <div className="flex gap-1 overflow-x-auto whitespace-nowrap">
            {STATUS_TABS.map((t) => (
              <Link
                key={t.key}
                href={statusHref(t.key)}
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
            headers={RECEIPT_HEADERS}
            rows={receiptRows.map((r: any) => [
              <span key="c" className="font-medium text-primary">
                {r.code}
              </span>,
              r.created_by ?? "—",
              warehouseById.get(r.warehouse_id) ?? "—",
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
                options={optionsFor(r.status)}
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
                status={receiptStatusBadge(receiptRows[i].status)}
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
          rows={lineRows.map((l: any) => {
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
              <span key="s">{receiptStatusBadge(l.material_receipts.status)}</span>,
            ];
          })}
          rowWrapper={(row, i) => {
            const r: any = receiptById.get(lineRows[i].receipt_id);
            if (!r) return row;
            return (
              <ReceiptFormDialog
                key={lineRows[i].id}
                suppliers={suppliers.data ?? []}
                warehouses={warehouses.data ?? []}
                pickItems={pickItems}
                doc={{ ...r, lines: linesByReceipt.get(r.id) ?? [] }}
                status={receiptStatusBadge(r.status)}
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
            num(lineRows.reduce((s: number, l: any) => s + Number(l.quantity), 0)),
            num(lineRows.reduce((s: number, l: any) => s + (remainingByLot.get(l.lot_code) ?? 0), 0)),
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
