import Link from "next/link";
import { Plus, RefreshCw, Calendar, LayoutGrid, List, Filter, Save, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { ALL_ORDER_STATUSES, ORDER_STATUSES, SHIPPING_LABEL } from "@/lib/orderStatus";
import { buildStockByProduct } from "@/lib/product-picks";
import { buildCustomerPicks } from "@/lib/customer-picks";
import { orderProductLines } from "@/lib/order-lines";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { BulkSelect, BulkBar, BulkCheckAll, BulkCheckbox } from "@/components/dashboard/BulkSelect";
import { SortSelect } from "@/components/dashboard/SortSelect";
import { vnd, vndate, vntime } from "@/lib/format";
import { OrderEditDialog } from "./OrderEditDialog";
import { bulkUpdateOrderStatus, setOrderStatus } from "./actions";
import { countByStatus } from "@/lib/utils";
import { UtilityIcons } from "@/components/dashboard/UtilityIcons";
import { AutoSubmitForm } from "@/components/dashboard/AutoSubmitForm";

const UTILITY_ICONS = [RefreshCw, Calendar, LayoutGrid, List, Filter, Save, Trash2];

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cash: "Tiền mặt",
  bank_transfer: "Chuyển khoản",
  cod: "COD",
};

const SORTS = [
  { value: "created_desc", label: "Mới tạo trước" },
  { value: "created_asc", label: "Cũ tạo trước" },
  { value: "name_asc", label: "Khách hàng A → Z" },
  { value: "name_desc", label: "Khách hàng Z → A" },
] as const;

// Nút đặc màu theo trạng thái ngay trên dòng, đổi được tại chỗ (kiểu Pancake) —
// "cancelled" luôn có mặt để huỷ đơn từ dòng, thay cho nút Huỷ ở trang chi
// tiết cũ (đã xoá); đơn đã huỷ thì khoá hẳn (StatusSelect disabled).
const ORDER_STATUS_OPTIONS: StatusOption[] = [
  { slug: "new", label: "Mới", cls: "bg-muted-foreground" },
  { slug: "pending", label: "Chờ hàng", cls: "bg-muted-foreground" },
  { slug: "priority", label: "Ưu tiên xuất đơn", cls: "bg-accent" },
  { slug: "confirmed", label: "Xác nhận đơn hàng", cls: "bg-secondary" },
  { slug: "packing", label: "Đang đóng hàng", cls: "bg-primary" },
  { slug: "awaiting_shipment", label: "Chờ chuyển hàng", cls: "bg-primary" },
  { slug: "shipped", label: "Gửi hàng đi", cls: "bg-secondary" },
  { slug: "paid", label: "Đã thu tiền", cls: "bg-secondary" },
  { slug: "cancelled", label: "Đã huỷ", cls: "bg-destructive" },
];

const ORDER_HEADERS = [
  "ID",
  "Hoá đơn",
  "Thời gian tạo",
  "Hình thức thanh toán",
  "Khách hàng",
  "Mã số thuế/CCCD",
  "SĐT",
  "Địa chỉ nhận hàng",
  "Sản phẩm",
  "Tổng tiền",
  "Dự kiến nhận hàng",
  "Vận chuyển",
  "Hạn bàn giao",
  "Cập nhật TT",
  "Trạng thái",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; order?: string; sort?: string; from?: string; to?: string }>;
}) {
  const { status: statusFilter = "all", q = "", order: openId = "", sort = SORTS[0].value, from = "", to = "" } =
    await searchParams;
  const supabase = await createClient();

  // products/lots/staff phục vụ modal sửa đơn (mở lại form bán hàng ngay trên
  // danh sách), order_items lấy thêm unit_price/product_id để dựng lại các
  // dòng hàng — xem draftFromOrder.
  const [{ data: orders }, productRes, lotRes, staffRes, customerRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "*, customers(id, name, phone, email), order_items(quantity, unit_price, product_lots(product_id, products(name, unit)))"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, code, name, unit, sale_price, allow_negative_stock")
      .eq("is_active", true)
      .order("name"),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase.from("v_staff").select("id, email").order("email"),
    // select("*"): thẻ khách trong modal sửa đơn cần cả bộ cột để mở modal hồ sơ.
    supabase.from("customers").select("*").order("name"),
  ]);

  const stockByProduct = buildStockByProduct(lotRes.data ?? []);
  const products = (productRes.data ?? []).map((p) => ({
    ...p,
    stock: stockByProduct.get(p.id) ?? 0,
  }));
  const staff = staffRes.data ?? [];
  const customerPicks = buildCustomerPicks(customerRes.data ?? [], orders ?? []);
  // select("*") ở trên đã lấy invoice_tax_code/cccd nếu cột đó tồn tại — tra
  // qua map này thay vì join thẳng cột đó vào query orders (join tường minh
  // một cột chưa chắc đã có sẵn trên DB thật sẽ làm literally cả bảng đơn
  // hàng trống trơn nếu cột thiếu, xem 0028).
  const taxCodeByCustomer = new Map(
    (customerRes.data ?? []).map((c: any) => [c.id, c.invoice_tax_code || c.cccd || ""])
  );

  // Tìm theo mã đơn / khách hàng / SĐT / ghi chú nội bộ, áp trước khi đếm tab
  // để số trên tab khớp với bảng đang hiển thị (cùng kỹ thuật với kiểm kho).
  const term = q.trim().toLowerCase();
  const matchesQuery = (o: any) =>
    !term ||
    `${o.code} ${o.customers?.name ?? ""} ${o.customers?.phone ?? ""} ${o.note_internal ?? ""}`
      .toLowerCase()
      .includes(term);
  // Lọc theo ngày đặt (order_date dạng YYYY-MM-DD nên so chuỗi là đủ).
  const matchesDate = (o: { order_date: string }) => (!from || o.order_date >= from) && (!to || o.order_date <= to);
  const all = (orders ?? []).filter((o) => matchesQuery(o) && matchesDate(o));
  const status = statusFilter === "all" ? "" : statusFilter;
  // Giữ tìm kiếm + khoảng ngày khi bấm tab trạng thái / tìm kiếm.
  const keep = Object.fromEntries(Object.entries({ q, from, to }).filter(([, v]) => v));

  const pills = [{ slug: "all", label: "Tất cả" }, ...ALL_ORDER_STATUSES];
  const counts = countByStatus(all);
  counts.all = all.length;

  const rows = statusFilter === "all" ? all : all.filter((o: any) => o.status === statusFilter);
  if (sort === "created_asc") rows.reverse();
  else if (sort === "name_asc" || sort === "name_desc") {
    rows.sort((a: any, b: any) => (a.customers?.name ?? "").localeCompare(b.customers?.name ?? "", "vi"));
    if (sort === "name_desc") rows.reverse();
  }

  // Cả export lẫn bảng đều cần products theo từng dòng — tính 1 lần thay vì
  // gọi orderProductLines(o) riêng trong mỗi rows.map().
  const rowsWithProducts = rows.map((o: any) => ({ o, products: orderProductLines(o) }));
  const rowIds = rowsWithProducts.map(({ o }) => o.id as string);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 max-md:rounded-xl max-md:border max-md:bg-card max-md:p-3">
        {/* Mobile: hàng 1 là ô tìm + sắp xếp, hàng 2 là 2 nút. */}
        <div className="flex items-center gap-3 max-md:w-full max-md:gap-2 max-md:[&>form]:flex-1">
          <span className="shrink-0 max-md:hidden border-b-2 border-primary px-1 pb-2 text-sm font-medium whitespace-nowrap text-primary">
            Tất cả
          </span>
          <SearchBox
            action="/don-hang"
            hidden={{ status, from, to }}
            defaultValue={q}
            placeholder="Mã đơn / Khách hàng / SĐT / Ghi chú"
          />
          <SortSelect options={SORTS} />
        </div>
        <AutoSubmitForm action="/don-hang" className="flex items-center gap-2 text-sm max-md:w-full">
          {Object.entries({ status, q, sort: sort === SORTS[0].value ? "" : sort })
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
          <input type="date" name="from" aria-label="Từ ngày" defaultValue={from} className="h-9 min-w-0 rounded-lg border bg-muted px-2 max-md:h-10 max-md:flex-1" />
          <span className="text-muted-foreground">–</span>
          <input type="date" name="to" aria-label="Đến ngày" defaultValue={to} className="h-9 min-w-0 rounded-lg border bg-muted px-2 max-md:h-10 max-md:flex-1" />
        </AutoSubmitForm>
        <div className="flex gap-2 max-md:w-full max-md:[&>*]:h-10 max-md:[&>*]:flex-1">
          <Button variant="outline" disabled>
            Chọn đơn
          </Button>
          <Button variant="outline" disabled>
            Vận hành
          </Button>
          <Button variant="outline" disabled>
            Xuất
          </Button>
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <ExportButton
            filename="don-hang"
            headers={ORDER_HEADERS}
            rows={rowsWithProducts.map(({ o, products: lineProducts }) => [
              o.code,
              o.note_invoice ?? "",
              vntime(o.created_at),
              PAYMENT_METHOD_LABEL[o.payment_method] ?? "",
              o.customers?.name ?? "",
              taxCodeByCustomer.get(o.customer_id) || "",
              o.customers?.phone ?? "",
              o.recipient_address ?? "",
              lineProducts.map(([name, qty]) => `${name} x ${qty}`).join("; "),
              o.total_amount,
              vndate(o.expected_delivery_at),
              o.shipping_unit ? (SHIPPING_LABEL[o.shipping_unit] ?? o.shipping_unit) : "",
              vndate(o.handover_deadline_at),
              vntime(o.updated_at),
              o.status,
            ])}
          />
          <Button asChild>
            <Link href="/ban-hang">
              <Plus className="size-4" /> Tạo đơn
            </Link>
          </Button>
        </div>
      </div>

      {/* Hàng tab/icon này toàn chỗ giữ chỗ — mobile giấu cho gọn. */}
      <div className="flex items-center justify-between max-md:hidden">
        <div className="flex gap-4 text-sm">
          <span className="border-b-2 border-primary pb-2 font-medium text-primary">Đơn hàng</span>
          <span className="pb-2 text-muted-foreground/50">Cần xử lý</span>
          <span className="pb-2 text-muted-foreground/50">Trễ giao</span>
          <span className="pb-2 text-muted-foreground/50">Vị trí</span>
        </div>
        <UtilityIcons icons={UTILITY_ICONS} />
      </div>

      <BulkSelect>
        <BulkBar
          ids={rowIds}
          // 'cancelled' cố tình vắng mặt: huỷ đơn phải qua cancel_order để hoàn
          // tồn kho, không đi đường đổi trạng thái phẳng (xem actions.ts).
          options={ORDER_STATUSES.map((s) => ({ value: s.slug, label: s.label }))}
          action={bulkUpdateOrderStatus}
        >
          <FilterPills
            pills={pills}
            active={statusFilter}
            href={(slug) => pillHref("/don-hang", "status", slug, keep)}
            count={(slug) => counts[slug] ?? 0}
          />
        </BulkBar>

        <DataTable
          // Mobile: bố cục thẻ riêng theo #dt-don-hang trong globals.css.
          tableId="don-hang"
          mobileHide={[
            "Hoá đơn",
            "Hình thức thanh toán",
            "Mã số thuế/CCCD",
            "Địa chỉ nhận hàng",
            "Dự kiến nhận hàng",
            "Vận chuyển",
            "Hạn bàn giao",
            "Cập nhật TT",
          ]}
          headers={[<BulkCheckAll key="all" ids={rowIds} />, ...ORDER_HEADERS]}
          rowWrapper={(row, i) => (
            <OrderEditDialog
              key={rowsWithProducts[i].o.id}
              order={rowsWithProducts[i].o}
              items={rowsWithProducts[i].o.order_items ?? []}
              products={products}
              staff={staff}
              customers={customerPicks}
              defaultOpen={rowsWithProducts[i].o.id === openId}
            >
              {row}
            </OrderEditDialog>
          )}
          rows={rowsWithProducts.map(({ o, products: lineProducts }) => {
            return [
              <BulkCheckbox key="sel" id={o.id} />,
              <span key="c" className="font-medium text-primary">
                {o.code}
              </span>,
              <span key="inv">{o.note_invoice || "—"}</span>,
              <span key="ca">{vntime(o.created_at)}</span>,
              <span key="pm">{PAYMENT_METHOD_LABEL[o.payment_method] ?? "—"}</span>,
              // Tên khách để trơn: cả dòng đã là nút mở modal sửa đơn, hồ sơ
              // khách mở từ thẻ khách *bên trong* modal đó.
              //
              // Bọc <span> chứ đừng trả về chuỗi trần. Đã thử: để chuỗi ở đúng ô
              // này thì render phía server ném "Primitive.button failed to slot
              // onto its children" từ DialogTrigger của dòng (GET 500, client
              // render lại nên trang vẫn hiện) — bọc lại là hết. Chưa truy ra cơ
              // chế; các ô chuỗi trần khác trong cùng bảng lại không sao, nên
              // đừng suy ra luật chung từ dòng này.
              <span key="cu">{o.customers?.name ?? "—"}</span>,
              <span key="tax">{taxCodeByCustomer.get(o.customer_id) || "—"}</span>,
              o.customers?.phone || <span className="text-destructive">Chưa có SĐT</span>,
              <span key="addr">{o.recipient_address || "—"}</span>,
              lineProducts.length === 0 ? (
                <span className="text-destructive">Chưa có sản phẩm</span>
              ) : (
                `${lineProducts[0][0]} x ${lineProducts[0][1]}` +
                (lineProducts.length > 1 ? ` +${lineProducts.length - 1}` : "")
              ),
              vnd(o.total_amount),
              vndate(o.expected_delivery_at),
              o.shipping_unit ? (
                <span key="vc" className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                  {SHIPPING_LABEL[o.shipping_unit] ?? o.shipping_unit}
                </span>
              ) : (
                "—"
              ),
              vndate(o.handover_deadline_at),
              vntime(o.updated_at),
              <StatusSelect
                key="s"
                value={o.status}
                options={ORDER_STATUS_OPTIONS}
                action={setOrderStatus.bind(null, o.id)}
                disabled={o.status === "cancelled"}
              />,
            ];
          })}
          empty="Chưa có đơn hàng"
        />
      </BulkSelect>
    </div>
  );
}
