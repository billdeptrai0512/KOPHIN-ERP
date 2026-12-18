import { Input } from "@/components/ui/input";
import Link from "next/link";
import { Plus, RefreshCw, Calendar, LayoutGrid, List, Filter, Save, Trash2, Clock, Package, Phone, Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { OrderTags, type TagDef } from "./OrderTags";
import { getTableLayout } from "@/lib/tableLayout";
import { MobileFilters } from "./MobileFilters";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { UtilityIcons } from "@/components/dashboard/UtilityIcons";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { ALL_ORDER_STATUSES, ORDER_STATUSES, ORDER_STATUS_BG, isBackward } from "@/lib/orderStatus";
import { orderProductLines } from "@/lib/order-lines";
import { variantLabel } from "@/lib/product-picks";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { BulkSelect, BulkBar, BulkCheckAll, BulkCheckbox } from "@/components/dashboard/BulkSelect";
import { SortSelect } from "@/components/dashboard/SortSelect";
import { normPhone, vnd, vndate, vntime } from "@/lib/format";
import { RowLink } from "./RowLink";
import { bulkUpdateOrderStatus, setOrderStatus } from "./actions";
import { countByStatus } from "@/lib/utils";
import { AutoSubmitForm } from "@/components/dashboard/AutoSubmitForm";
import { isoDay } from "@/lib/stats";
import { getShippingUnits } from "@/lib/settings";
import { PullToRefresh } from "@/components/dashboard/PullToRefresh";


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
// "new" là mặc định của đơn vừa tạo — chỉ hiện trên nút, không chọn lại được.
const ORDER_STATUS_OPTIONS: StatusOption[] = ALL_ORDER_STATUSES.map((s) => ({
  ...s,
  cls: ORDER_STATUS_BG[s.slug],
  hidden: s.slug === "new",
}));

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
  "Cập nhật TT",
  "Thẻ",
  "Trạng thái",
];

const UTILITY_ICONS = [RefreshCw, Calendar, LayoutGrid, List, Filter, Save, Trash2];

// Bỏ param rỗng để URL gọn.
const compact = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string; q?: string; sort?: string; from?: string; to?: string;
    tfrom?: string; tto?: string; ship?: string; pay?: string; customer?: string;
  }>;
}) {
  // Không có from/to trên URL là xem đơn của mọi thời gian.
  const params = await searchParams;
  // eslint-disable-next-line react-hooks/purity -- server component, mỗi request render một lần
  const now = Date.now();
  const {
    status: rawStatus = "all",
    q = "",
    sort = SORTS[0].value,
    from = "",
    to = "",
    tfrom = "",
    tto = "",
    ship = "",
    pay = "",
    customer = "",
  } = params;
  // ?status= lạ (hoặc gõ tay sai) thì về "Tất cả"; bộ lọc điện thoại gửi nhiều trạng thái cách nhau dấu phẩy.
  const statusFilter = rawStatus.split(",").every((s) => s === "all" || ALL_ORDER_STATUSES.some((a) => a.slug === s)) ? rawStatus : "all";
  const supabase = await createClient();

  const [{ data: orders }, customerRes, tagRes, shippingUnits, variantRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "*, customers(id, name, phone, email), order_items(*, product_lots(product_id, products(name, unit)))"
      )
      .order("created_at", { ascending: false }),
    supabase.from("customers").select("*").order("name"),
    supabase.from("order_tags").select("name, color").order("created_at"),
    getShippingUnits(),
    supabase.from("product_variants").select("id, attribute_values"),
  ]);
  const tagCatalog: TagDef[] = tagRes.data ?? [];

  // select("*") ở trên đã lấy invoice_tax_code/cccd nếu cột đó tồn tại — tra
  // qua map này thay vì join thẳng cột đó vào query orders (join tường minh
  // một cột chưa chắc đã có sẵn trên DB thật sẽ làm literally cả bảng đơn
  // hàng trống trơn nếu cột thiếu, xem 0028).
  const taxCodeByCustomer = new Map(
    (customerRes.data ?? []).map((c) => [c.id, c.invoice_tax_code || c.cccd || ""])
  );

  // Tìm theo mã đơn / khách hàng / SĐT / ghi chú nội bộ, áp trước khi đếm tab
  // để số trên tab khớp với bảng đang hiển thị (cùng kỹ thuật với kiểm kho).
  const term = /^[\d\s.\-()+]+$/.test(q.trim()) ? normPhone(q.trim()) : q.trim().toLowerCase();
  const matchesQuery = (o: any) =>
    !term ||
    `${o.code} ${o.customers?.name ?? ""} ${o.customers?.phone ?? ""} ${normPhone(o.customers?.phone ?? "")} ${o.note_internal ?? ""} ${(o.tags ?? []).join(" ")}`
      .toLowerCase()
      .includes(term);
  // Lọc theo ngày đặt (order_date dạng YYYY-MM-DD nên so chuỗi là đủ).
  // Chọn ngược (từ > đến) thì đổi chỗ, như Thống kê.
  const [lo, hi] = from && to && from > to ? [to, from] : [from, to];
  const matchesDate = (o: { order_date: string }) => (!lo || o.order_date >= lo) && (!hi || o.order_date <= hi);
  // Giờ (bảng "Chọn thời gian" trên điện thoại): cắt ở hai đầu khoảng ngày theo giờ tạo đơn, giờ VN.
  const matchesTime = (o: { order_date: string; created_at: string }) => {
    if (!tfrom && !tto) return true;
    const time = new Date(o.created_at).toLocaleTimeString("en-GB", { timeZone: "Asia/Ho_Chi_Minh" }).slice(0, 5);
    const at = `${o.order_date} ${time}`;
    return (!lo || at >= `${lo} ${tfrom || "00:00"}`) && (!hi || at <= `${hi} ${tto || "23:59"}`);
  };
  const matchesPicks = (o: any) =>
    (!customer || o.customer_id === customer) && (!ship || o.shipping_unit === ship) && (!pay || o.payment_method === pay);
  const all = (orders ?? []).filter((o) => matchesQuery(o) && matchesDate(o) && matchesTime(o) && matchesPicks(o));
  const status = statusFilter === "all" ? "" : statusFilter;
  // Giữ tìm kiếm + bộ lọc khi bấm tab trạng thái / tìm kiếm / đổi ngày.
  const filters = { q, from, to, tfrom, tto, ship, pay, customer };
  const keep = compact(filters);
  const sortParam = sort === SORTS[0].value ? "" : sort;
  const dateHidden = { status, q, sort: sortParam, ship, pay, customer };

  const pills = [{ slug: "all", label: "Tất cả" }, ...ALL_ORDER_STATUSES];
  const counts = countByStatus(all);
  counts.all = all.length;

  // Bộ lọc điện thoại chọn được nhiều trạng thái: "new,packing".
  const wanted = status.split(",");
  const rows = status ? all.filter((o) => wanted.includes(o.status)) : all;
  if (sort === "created_asc") rows.reverse();
  else if (sort === "name_asc" || sort === "name_desc") {
    rows.sort((a: any, b: any) => (a.customers?.name ?? "").localeCompare(b.customers?.name ?? "", "vi"));
    if (sort === "name_desc") rows.reverse();
  }

  // Cả export lẫn bảng đều cần products theo từng dòng — tính 1 lần thay vì
  // gọi orderProductLines(o) riêng trong mỗi rows.map().
  const labels = new Map((variantRes.data ?? []).map((v) => [v.id, variantLabel(v)]));
  const rowsWithProducts = rows.map((o) => ({ o, products: orderProductLines(o, labels) }));
  const rowIds = rowsWithProducts.map(({ o }) => o.id as string);

  return (
    <div className="space-y-3">
      <PullToRefresh />
      {/* Mobile: dải trắng tràn mép + divider dưới, như hàng kỳ ở Tổng quan (MobileStats). */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 max-md:-mx-3 max-md:-mt-3 max-md:bg-card max-md:p-3">
        {/* Mobile: ô tìm + nút Tạo đơn vuông 44px; sắp xếp và ngày nằm trên header. */}
        {/* Ô tìm giãn theo chỗ trống (tới max-w-md) cho placeholder hiện đủ. */}
        <div className="flex flex-1 items-center gap-3 max-md:w-full max-md:gap-2 [&>form]:flex-1 md:[&>form]:max-w-md max-md:[&_input]:h-11">
          <SearchBox
            action="/don-hang"
            hidden={{ ...filters, q: "", status, sort: sortParam }}
            defaultValue={q}
            placeholder="Tìm mã đơn, khách, SĐT"
          />
          <div className="max-md:hidden">
            <SortSelect options={SORTS} />
          </div>
          <Button asChild size="icon" className="size-11 shrink-0 md:hidden">
            <Link href="/ban-hang" aria-label="Tạo đơn">
              <Plus className="size-5" />
            </Link>
          </Button>
        </div>
        <AutoSubmitForm
          action="/don-hang"
          hidden={dateHidden}
          className="flex items-center gap-2 text-sm max-md:hidden"
        >
          <Input type="date" name="from" aria-label="Từ ngày" defaultValue={from} className="h-9 w-32 px-2" />
          <span className="text-muted-foreground">–</span>
          <Input type="date" name="to" aria-label="Đến ngày" defaultValue={to} className="h-9 w-32 px-2" />
        </AutoSubmitForm>
      </div>

      {/* Tab/icon là chỗ giữ chỗ — mobile chỉ còn Xuất + lọc + lịch (Tạo đơn lên cạnh ô tìm). */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-4 text-sm max-md:hidden">
          <span className="border-b-2 border-primary pb-2 font-medium text-primary">Đơn hàng</span>
          <span className="pb-2 text-muted-foreground/50">Cần xử lý</span>
          <span className="pb-2 text-muted-foreground/50">Trễ giao</span>
          <span className="pb-2 text-muted-foreground/50">Vị trí</span>
        </div>
        <div className="flex items-center gap-3 max-md:w-full">
          <div className="max-md:hidden">
            <UtilityIcons icons={UTILITY_ICONS} />
          </div>
          <div className="flex gap-2 max-md:w-full max-md:[&>*]:h-10 max-md:[&>button]:flex-1 max-md:[&>button]:bg-card">
            <ExportButton
              filename="don-hang"
              headers={ORDER_HEADERS}
              rows={rowsWithProducts.map(({ o, products: lineProducts }) => [
                o.code,
                o.note_invoice ?? "",
                vntime(o.created_at),
                PAYMENT_METHOD_LABEL[o.payment_method ?? ""] ?? "",
                o.customers?.name ?? "",
                taxCodeByCustomer.get(o.customer_id ?? "") || "",
                o.customers?.phone ?? "",
                o.recipient_address ?? "",
                lineProducts.map(([name, qty]) => `${name} x ${qty}`).join("; "),
                o.total_amount,
                vndate(o.expected_delivery_at),
                o.shipping_unit ?? "",
                vntime(o.updated_at),
                (o.tags ?? []).join("; "),
                o.status,
              ])}
            />
            <Button asChild className="max-md:hidden">
              <Link href="/ban-hang">
                <Plus className="size-4" /> Tạo đơn
              </Link>
            </Button>
            <MobileFilters
              params={compact({ ...filters, status, sort: sortParam })}
              today={isoDay(now)}
              customers={(customerRes.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
              payments={Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => ({ value, label }))}
              shippingUnits={shippingUnits}
            />
          </div>
        </div>
      </div>

      <BulkSelect>
        <BulkBar
          ids={rowIds}
          // 'cancelled' cố tình vắng mặt: huỷ đơn phải qua cancel_order để hoàn
          // tồn kho, không đi đường đổi trạng thái phẳng (xem actions.ts).
          options={ORDER_STATUSES.filter((s) => s.slug !== "new").map((s) => ({ value: s.slug, label: s.label }))}
          action={bulkUpdateOrderStatus}
          rowMenu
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
          layout={await getTableLayout("don-hang")}
          mobileHide={[
            "Hoá đơn",
            "Hình thức thanh toán",
            "Mã số thuế/CCCD",
            "Địa chỉ nhận hàng",
            "Dự kiến nhận hàng",
            "Cập nhật TT",
          ]}
          headers={[<BulkCheckAll key="all" ids={rowIds} />, ...ORDER_HEADERS]}
          rowWrapper={(row, i) => (
            <RowLink
              key={rowsWithProducts[i].o.id}
              href={`/don-hang/${rowsWithProducts[i].o.id}`}
              id={rowsWithProducts[i].o.id}
              code={rowsWithProducts[i].o.code}
              token={rowsWithProducts[i].o.track_token}
            >
              {row}
            </RowLink>
          )}
          rows={rowsWithProducts.map(({ o, products: lineProducts }) => {
            return [
              <BulkCheckbox key="sel" id={o.id} />,
              <Link key="c" href={`/don-hang/${o.id}`} className="font-medium text-primary">
                {o.code}
              </Link>,
              <span key="inv">{o.note_invoice || "—"}</span>,
              <span key="ca" className="flex items-center gap-1.5">
                <Clock className="size-4 md:hidden" />
                {vntime(o.created_at)}
              </span>,
              <span key="pm">{PAYMENT_METHOD_LABEL[o.payment_method ?? ""] ?? "—"}</span>,
              // Tên khách để trơn: cả dòng đã dẫn sang chi tiết đơn, hồ sơ khách mở
              // từ thẻ khách trong đó. Giữ <span>: chuỗi trần ở ô này từng làm
              // Slot bọc dòng ném lỗi lúc render phía server.
              <span key="cu">{o.customers?.name || <span className="text-destructive">Chưa có tên khách hàng</span>}</span>,
              <span key="tax">{taxCodeByCustomer.get(o.customer_id ?? "") || "—"}</span>,
              <span key="phone" className="flex items-center gap-1.5">
                <Phone className="size-4 text-primary md:hidden" />
                {o.customers?.phone || <span className="text-destructive">Chưa có SĐT</span>}
              </span>,
              <span key="addr">{o.recipient_address || "—"}</span>,
              <span key="sp" className="flex items-center gap-1.5">
                <Package className="size-4 shrink-0 md:hidden" />
                {lineProducts.length === 0 ? (
                  <span className="text-destructive">Chưa có sản phẩm</span>
                ) : (
                  lineProducts.length > 1 ? "Nhiều sản phẩm" : `${lineProducts[0][0]} x ${lineProducts[0][1]}`
                )}
              </span>,
              vnd(o.total_amount),
              vndate(o.expected_delivery_at),
              o.shipping_unit ? (
                <span key="vc" className="inline-flex items-center gap-1 text-sm font-medium">
                  <Truck className="size-4 text-primary md:hidden" />
                  {o.shipping_unit}
                </span>
              ) : (
                <span key="vc" className="max-md:hidden">—</span>
              ),
              vntime(o.updated_at),
              <OrderTags key="tags" id={o.id} tags={o.tags ?? []} catalog={tagCatalog} />,
              <StatusSelect
                key="s"
                value={o.status}
                options={ORDER_STATUS_OPTIONS.map((x) => ({ ...x, hidden: x.hidden || isBackward(o.status, x.slug) }))}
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
