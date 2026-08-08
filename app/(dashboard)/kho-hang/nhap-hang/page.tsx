import Link from "next/link";
import { RefreshCw, Calendar, Tag, MapPin, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { vnd, vntime, num } from "@/lib/format";
import { buildProductPicks } from "@/lib/product-picks";
import { RECEIPT_STATUS_LABEL as STATUS_LABEL } from "@/lib/receiptStatus";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { ReceiptFormDialog } from "./ReceiptFormDialog";
import { setProductReceiptStatus } from "./actions";

const STATUS_CLASS: Record<string, string> = {
  draft: "text-muted-foreground",
  approved: "text-primary",
  partial: "text-amber-600",
  confirmed: "text-secondary",
  cancelled: "text-destructive",
};
const KIND_LABEL: Record<string, string> = { phieu_chi: "Tạo phiếu chi", dieu_chinh: "Nhập điều chỉnh" };

// Nút trạng thái đặc màu ngay trên dòng, như Pancake. Chỉ hiện những trạng thái
// đi tới được: 'confirmed' phải chốt từ modal (mới sinh lô), phiếu đã nhập kho
// chỉ còn đường huỷ, phiếu đã huỷ thì hết đường.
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
  searchParams: Promise<{ view?: string; status?: string; q?: string }>;
}) {
  const { view = "phieu", status: statusFilter = "", q = "" } = await searchParams;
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
    (r: any) => !term || `${r.code} ${r.note ?? ""}`.toLowerCase().includes(term)
  );

  // Phiếu nháp chưa sinh lô nên không có dòng nào trong product_lots — "Còn
  // trong kho" của phiếu đó là 0, không phải thiếu dữ liệu.
  const remainingByLot = new Map(
    (lots.data ?? []).map((l: any) => [l.lot_code, Number(l.quantity_remaining)])
  );

  const receiptQty = (r: any) =>
    (r.product_receipt_lines ?? []).reduce((s: number, l: any) => s + Number(l.quantity), 0);
  const receiptRemaining = (r: any) =>
    (r.product_receipt_lines ?? []).reduce(
      (s: number, l: any) => s + (remainingByLot.get(l.lot_code) ?? 0),
      0
    );
  const receiptMoney = (r: any) =>
    (r.product_receipt_lines ?? []).reduce(
      (s: number, l: any) => s + Number(l.quantity) * Number(l.unit_cost ?? 0),
      0
    ) +
    Number(r.shipping_fee ?? 0) -
    Number(r.discount ?? 0);

  // Lọc trong bộ nhớ: cần đếm cả 6 tab nên dù sao cũng phải tải hết phiếu.
  const counts: Record<string, number> = { "": all.length };
  for (const r of all) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const countByStatus = (s: string) => counts[s] ?? 0;
  const rows = (statusFilter === "" ? all : all.filter((r: any) => r.status === statusFilter)).map((r: any) => ({
    ...r,
    qty: receiptQty(r),
    remaining: receiptRemaining(r),
    money: receiptMoney(r),
  }));

  const totalQty = rows.reduce((s: number, r: any) => s + r.qty, 0);
  const totalRemaining = rows.reduce((s: number, r: any) => s + r.remaining, 0);
  const totalMoney = rows.reduce((s: number, r: any) => s + r.money, 0);
  // "Tổng tiền còn lại" = giá trị phần hàng chưa xuất khỏi kho, tính theo đơn
  // giá nhập của chính dòng đó (không gánh phí vận chuyển / chiết khấu).
  const totalRemainingMoney = rows.reduce(
    (s: number, r: any) =>
      s +
      (r.product_receipt_lines ?? []).reduce(
        (t: number, l: any) => t + (remainingByLot.get(l.lot_code) ?? 0) * Number(l.unit_cost ?? 0),
        0
      ),
    0
  );

  // Bấm vào dòng để mở modal sửa — gom sẵn dòng hàng theo từng phiếu.
  const linesByReceipt = new Map<string, any[]>();
  for (const l of lines.data ?? []) {
    const arr = linesByReceipt.get(l.receipt_id) ?? [];
    arr.push(l);
    linesByReceipt.set(l.receipt_id, arr);
  }
  // Tab "Theo mẫu mã" cũng mở đúng phiếu chứa dòng đó, nên phải tra được phiếu
  // từ id — `rows` đã lọc theo trạng thái nên không dùng lại được.
  const receiptById = new Map((all as any[]).map((r) => [r.id, r]));

  // Tab "Theo mẫu mã": mỗi dòng phiếu nhập là 1 dòng.
  const lineRows = (lines.data ?? [])
    .filter(
      (l: any) =>
        l.product_receipts &&
        (!term ||
          `${l.product_receipts.code} ${l.products?.name ?? ""} ${l.products?.code ?? ""}`
            .toLowerCase()
            .includes(term))
    )
    .sort((a: any, b: any) => (a.product_receipts.created_at < b.product_receipts.created_at ? 1 : -1));

  const statusHref = (s: string) =>
    pillHref("/kho-hang/nhap-hang", "status", s, { view: "phieu", ...(q ? { q } : {}) });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex w-fit shrink-0 gap-1 rounded-lg bg-muted p-1 whitespace-nowrap">
            {VIEWS.map((v) => (
              <Link
                key={v.key}
                href={`/kho-hang/nhap-hang?${new URLSearchParams({ view: v.key, ...(q ? { q } : {}) })}`}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  view === v.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {v.label}
              </Link>
            ))}
          </div>
          <SearchBox action="/kho-hang/nhap-hang" hidden={{ view, status: statusFilter }} defaultValue={q} />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Tính giá vốn
          </Button>
          <Button variant="outline" disabled>
            Vận hành
          </Button>
          {view === "phieu" ? (
            <ExportButton
              filename="phieu-nhap-hang"
              headers={RECEIPT_HEADERS}
              rows={rows.map((r: any) => [
                r.code,
                r.created_by ?? "",
                "Kho thành phẩm",
                r.note ?? "",
                r.suppliers?.name ?? "",
                KIND_LABEL[r.kind] ?? r.kind,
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
              filename="nhap-hang-theo-mau-ma"
              headers={LINE_HEADERS}
              rows={lineRows.map((l: any) => [
                l.product_receipts.code,
                l.products?.name ?? "",
                l.products?.code ?? "",
                "",
                KIND_LABEL[l.product_receipts.kind] ?? l.product_receipts.kind,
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
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <ReceiptFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems} />
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">
          {VIEWS.find((v) => v.key === view)?.label}
        </span>
        <div className="flex gap-1 text-muted-foreground/50">
          {UTILITY_ICONS.map((Icon, i) => (
            <button key={i} type="button" disabled className="rounded p-1.5">
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {view === "phieu" && (
        <>
          <FilterPills
            pills={TABS}
            active={statusFilter}
            href={statusHref}
            count={countByStatus}
          />

          <DataTable
            headers={RECEIPT_HEADERS}
            rowWrapper={(row, i) => (
              <ReceiptFormDialog
                key={rows[i].id}
                suppliers={suppliers.data ?? []}
                pickItems={pickItems}
                doc={{ ...rows[i], lines: linesByReceipt.get(rows[i].id) ?? [] }}
                status={
                  <Badge variant="outline" className={STATUS_CLASS[rows[i].status] ?? "text-muted-foreground"}>
                    {STATUS_LABEL[rows[i].status] ?? rows[i].status}
                  </Badge>
                }
              >
                {row}
              </ReceiptFormDialog>
            )}
            rows={rows.map((r: any) => [
              <span key="c" className="font-medium text-primary">
                {r.code}
              </span>,
              r.created_by ?? "—",
              "Kho thành phẩm",
              r.note || "—",
              r.suppliers?.name ?? "—",
              KIND_LABEL[r.kind] ?? r.kind,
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
                options={optionsFor(r.status)}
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
            const r: any = receiptById.get(lineRows[i].receipt_id);
            if (!r) return row;
            return (
              <ReceiptFormDialog
                key={lineRows[i].id}
                suppliers={suppliers.data ?? []}
                pickItems={pickItems}
                doc={{ ...r, lines: linesByReceipt.get(r.id) ?? [] }}
                status={
                  <Badge variant="outline" className={STATUS_CLASS[r.status] ?? "text-muted-foreground"}>
                    {STATUS_LABEL[r.status] ?? r.status}
                  </Badge>
                }
              >
                {row}
              </ReceiptFormDialog>
            );
          }}
          rows={lineRows.map((l: any) => {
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
              KIND_LABEL[l.product_receipts.kind] ?? l.product_receipts.kind,
              l.note || "—",
              "Kho thành phẩm",
              num(l.quantity),
              remaining == null ? "—" : num(remaining),
              vnd(l.unit_cost ?? 0),
              vntime(l.product_receipts.created_at),
              <Badge
                key="s"
                variant="outline"
                className={STATUS_CLASS[l.product_receipts.status] ?? "text-muted-foreground"}
              >
                {STATUS_LABEL[l.product_receipts.status] ?? l.product_receipts.status}
              </Badge>,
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
            num(lineRows.reduce((s: number, l: any) => s + Number(l.quantity), 0)),
            num(lineRows.reduce((s: number, l: any) => s + (remainingByLot.get(l.lot_code) ?? 0), 0)),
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
