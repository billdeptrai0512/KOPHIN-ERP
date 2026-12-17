import { DateFilter } from "@/components/dashboard/DateFilter";
import { dayParam, inDateRange, keepParams } from "@/lib/date-range";
import Link from "next/link";
import { getStaff } from "@/lib/supabase/staff";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { ViewTabs } from "@/components/layout/ViewTabs";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { num, vntime } from "@/lib/format";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { DocDetailDialog } from "@/components/dashboard/DocDetailDialog";
import { ProductionOrderFormDialog } from "./ProductionOrderFormDialog";
import { countByStatus, groupBy } from "@/lib/utils";

const ORDER_BOM_HEADERS = ["Nguyên phụ liệu", "Đơn vị", "Định mức / SP", "Tổng SL cần"];

const STATUS_LABEL: Record<string, string> = {
  draft: "Mới",
  in_progress: "Đang sản xuất",
  partial: "Sản xuất một phần",
  completed: "Hoàn thành",
  cancelled: "Hủy",
};

// key rỗng = tab "Tất cả"
const TABS = [
  { slug: "", label: "Tất cả" },
  { slug: "draft", label: "Mới" },
  { slug: "in_progress", label: "Đang sản xuất" },
  { slug: "partial", label: "Sản xuất một phần" },
  { slug: "completed", label: "Hoàn thành" },
  { slug: "cancelled", label: "Hủy" },
] as const;

const ORDER_HEADERS = [
  "Mã lệnh",
  "Sản phẩm",
  "Mẫu mã",
  "Trạng thái thanh toán",
  "Thẻ",
  "Kho hàng",
  "Người tạo",
  "Đã sản xuất",
  "Ghi chú sản xuất",
  "Thời gian tạo",
  "Trạng thái",
];

const STAT_HEADERS = ["Sản phẩm", "Mã sản phẩm", "Số lệnh", "SL kế hoạch", "Đã sản xuất", "Còn lại"];

const VIEWS = [
  { slug: "lenh", label: "Quản lý sản xuất" },
  { slug: "thong-ke", label: "Thống kê" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; view?: string; from?: string; to?: string }>;
}) {
  const { status = "", view = "lenh", from: rawFrom, to: rawTo } = await searchParams;
  const from = dayParam(rawFrom), to = dayParam(rawTo);
  const supabase = await createClient();
  const [ordersRes, products, productVariants, boms, warehouses, workshops, staffRes] = await Promise.all([
    supabase
      .from("production_orders")
      .select("*, products(code, name, unit), product_variants(code)")
      .order("created_at", { ascending: false }),
    supabase.from("products").select("id, code, name, unit, processing_cost").order("name"),
    supabase.from("product_variants").select("id, product_id, code").order("code"),
    supabase.from("boms").select("product_id, qty_per_unit, materials(name, unit)"),
    supabase.from("warehouses").select("id, name").order("name"),
    supabase.from("workshops").select("id, name").order("name"),
    getStaff(supabase),
  ]);

  const variantsByProduct = groupBy(productVariants.data ?? [], (v) => v.product_id);
  type ProductPick = {
    key: string;
    product_id: string;
    product_variant_id: string | null;
    name: string;
    code: string;
    variantCode: string;
    unit: string;
    processing_cost: number | null;
  };
  const productPicks = (products.data ?? []).flatMap((p: any): ProductPick[] => {
    const vs = variantsByProduct.get(p.id) ?? [];
    const base = { product_id: p.id, name: p.name, code: p.code, unit: p.unit, processing_cost: p.processing_cost };
    if (vs.length === 0) return [{ key: p.id, product_variant_id: null, variantCode: p.code, ...base }];
    return vs.map((v) => ({ key: v.id, product_variant_id: v.id, variantCode: v.code, ...base }));
  });

  const bomsByProduct: Record<string, { material_name: string; unit: string; qty_per_unit: number }[]> = {};
  for (const b of boms.data ?? []) {
    const arr = bomsByProduct[b.product_id] ?? [];
    arr.push({ material_name: (b.materials as any)?.name ?? "—", unit: (b.materials as any)?.unit ?? "", qty_per_unit: Number(b.qty_per_unit) });
    bomsByProduct[b.product_id] = arr;
  }

  // Lọc trong bộ nhớ: cần đếm cả 6 tab nên dù sao cũng phải tải hết lệnh.
  const allOrders = (ordersRes.data ?? []).filter((o) => inDateRange(o.created_at, from, to));
  const counts: Record<string, number> = { "": allOrders.length, ...countByStatus(allOrders) };
  const orders = status === "" ? allOrders : allOrders.filter((o) => o.status === status);

  // Tab "Thống kê": gộp sản lượng theo sản phẩm, lệnh đã huỷ không tính vào.
  const statsByProduct = new Map<string, { name: string; code: string; orders: number; planned: number; actual: number }>();
  for (const o of allOrders) {
    if (o.status === "cancelled") continue;
    const s = statsByProduct.get(o.product_id) ?? {
      name: o.products?.name ?? "—",
      code: o.products?.code ?? "—",
      orders: 0,
      planned: 0,
      actual: 0,
    };
    s.orders += 1;
    s.planned += Number(o.planned_qty ?? 0);
    s.actual += Number(o.actual_qty ?? 0);
    statsByProduct.set(o.product_id, s);
  }
  const statRows = [...statsByProduct.values()].sort((a, b) => b.planned - a.planned);
  const statTotals = statRows.reduce(
    (acc, r) => ({ orders: acc.orders + r.orders, planned: acc.planned + r.planned, actual: acc.actual + r.actual }),
    { orders: 0, planned: 0, actual: 0 }
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <ViewTabs tabs={VIEWS.map((v) => ({ key: v.slug, label: v.label, href: v.slug === "lenh" ? "/san-xuat" : `/san-xuat?view=${v.slug}` }))} active={view} />
        <div className="ml-auto flex gap-2 max-md:w-full">
          {view === "thong-ke" ? (
            <ExportButton
              className="max-md:h-10 max-md:flex-1"
              filename="thong-ke-san-xuat"
              headers={STAT_HEADERS}
              rows={statRows.map((r) => [r.name, r.code, r.orders, r.planned, r.actual, r.planned - r.actual])}
            />
          ) : (
            <ExportButton
              className="max-md:h-10 max-md:flex-1"
              filename="lenh-san-xuat"
              headers={ORDER_HEADERS}
              rows={orders.map((o) => [
                o.code,
                `${o.products?.name ?? ""} x ${o.planned_qty}`,
                o.product_variants?.code ?? o.products?.code ?? "",
                o.payment_status ?? "",
                (o.tags ?? []).join("; "),
                "Kho thành phẩm",
                o.created_by ?? "",
                `${o.actual_qty ?? 0} / ${o.planned_qty}`,
                o.note ?? "",
                vntime(o.created_at),
                STATUS_LABEL[o.status] ?? o.status,
              ])}
            />
          )}
          <DateFilter path="/san-xuat" params={keepParams({ view: view === "lenh" ? "" : view, status })} from={from} to={to} className="max-md:order-1" />
          <ProductionOrderFormDialog
            productPicks={productPicks}
            bomsByProduct={bomsByProduct}
            warehouses={warehouses.data ?? []}
            workshops={workshops.data ?? []}
            staff={staffRes}
          />
        </div>
      </div>

      {view === "thong-ke" ? (
        <DataTable
          headers={STAT_HEADERS}
          rows={statRows.map((r) => [
            r.name,
            <span key="c" className="font-medium text-primary">
              {r.code}
            </span>,
            num(r.orders),
            num(r.planned),
            num(r.actual),
            num(r.planned - r.actual),
          ])}
          footer={[
            "Tổng",
            "",
            num(statTotals.orders),
            num(statTotals.planned),
            num(statTotals.actual),
            num(statTotals.planned - statTotals.actual),
          ]}
          empty="Chưa có lệnh sản xuất nào để thống kê"
        />
      ) : (
        <>
          <FilterPills
            pills={TABS}
            active={status}
            href={(s) => pillHref("/san-xuat", "status", s, keepParams({ from, to }))}
            count={(s) => counts[s] ?? 0}
          />

          {/* ponytail: payment_status/tags (0018) chưa có writer — lệnh sản xuất
              không nối vào thanh toán và chưa có UI gắn thẻ, nên 2 cột này còn
              trống cho tới khi có luồng ghi. */}
          <DataTable
            headers={ORDER_HEADERS}
            rowWrapper={(row, i) => {
              const o = orders[i];
              const bomLines = bomsByProduct[o.product_id] ?? [];
              const planned = Number(o.planned_qty ?? 0);
              return (
                <DocDetailDialog
                  key={o.id}
                  title="Lệnh sản xuất"
                  code={o.code}
                  status={
                    <Badge variant="outline" className={o.status === "completed" ? "text-secondary" : "text-muted-foreground"}>
                      {STATUS_LABEL[o.status] ?? o.status}
                    </Badge>
                  }
                  info={[
                    ["Kho chứa hàng:", "Kho thành phẩm"],
                    ["Kho NPL:", "Kho nguyên liệu"],
                    ["Sản phẩm:", o.products?.name],
                    ["Mã sản phẩm:", o.products?.code],
                    ["Mã mẫu / Thuộc tính:", o.product_variants?.code ?? o.products?.code],
                    ["Người tạo:", o.created_by],
                    ["SL sản xuất:", `${num(o.actual_qty ?? 0)} / ${num(planned)}`],
                    ["Thời gian tạo:", vntime(o.created_at)],
                    ["Ghi chú sản xuất:", o.note],
                    ["", <Link key="d" href={`/san-xuat/${o.id}`} className="text-primary hover:underline">Xem chi tiết →</Link>],
                  ]}
                  headers={ORDER_BOM_HEADERS}
                  alignRight={[2, 3]}
                  rows={bomLines.map((b) => [
                    b.material_name,
                    <span key="u" className="text-muted-foreground">
                      {b.unit}
                    </span>,
                    num(b.qty_per_unit),
                    <span key="t" className="font-medium">
                      {num(b.qty_per_unit * planned)}
                    </span>,
                  ])}
                  summary={
                    <>
                      <span className="text-muted-foreground">Số NPL: {bomLines.length}</span>
                      <span className="font-medium">
                        SL sản xuất: {num(o.actual_qty ?? 0)} / {num(planned)}
                      </span>
                    </>
                  }
                >
                  {row}
                </DocDetailDialog>
              );
            }}
            rows={orders.map((o) => [
              <span key="c" className="font-medium text-primary">
                {o.code}
              </span>,
              <span key="p">
                {o.products?.name ?? "—"}{" "}
                <span className="text-muted-foreground">x {num(o.planned_qty)}</span>
              </span>,
              o.product_variants?.code ?? o.products?.code ?? "—",
              o.payment_status || "—",
              (o.tags ?? []).length ? (
                <span key="t" className="flex flex-wrap gap-1">
                  {(o.tags as string[]).map((t) => (
                    <Badge key={t} variant="outline">
                      {t}
                    </Badge>
                  ))}
                </span>
              ) : (
                "—"
              ),
              "Kho thành phẩm",
              o.created_by ?? "—",
              `${num(o.actual_qty ?? 0)} / ${num(o.planned_qty)}`,
              o.note || "—",
              vntime(o.created_at),
              <Badge key="s" variant="outline" className={o.status === "completed" ? "text-secondary" : "text-muted-foreground"}>
                {STATUS_LABEL[o.status] ?? o.status}
              </Badge>,
            ])}
            empty="Chưa có lệnh sản xuất"
          />
        </>
      )}
    </div>
  );
}
