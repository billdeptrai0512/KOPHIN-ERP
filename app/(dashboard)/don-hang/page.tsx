import Link from "next/link";
import {
  RefreshCw,
  Calendar,
  LayoutGrid,
  List,
  ArrowUpDown,
  Filter,
  Save,
  Trash2,
  StickyNote,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { ALL_ORDER_STATUSES, SHIPPING_LABEL, countOrdersByStatus } from "@/lib/orderStatus";
import { buildStockByProduct } from "@/lib/product-picks";
import { buildCustomerPicks } from "@/lib/customer-picks";
import { RowLink } from "@/components/dashboard/RowLink";
import { cn } from "@/lib/utils";
import { vnd, vndate, vntime } from "@/lib/format";
import { OrderEditDialog } from "./OrderEditDialog";

const UTILITY_ICONS = [RefreshCw, Calendar, LayoutGrid, List, ArrowUpDown, Filter, Save, Trash2];

const ORDER_HEADERS = [
  "ID",
  "VC",
  "Ghi chú",
  "Khách hàng",
  "SĐT",
  "Sản phẩm",
  "Tổng tiền",
  "Hạn bàn giao",
  "Thời gian tạo",
  "Cập nhật TT",
  "Trạng thái",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status: statusFilter = "all", q = "" } = await searchParams;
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
    supabase.from("customers").select("id, name, phone, email, address").order("name"),
  ]);

  const stockByProduct = buildStockByProduct(lotRes.data ?? []);
  const products = (productRes.data ?? []).map((p) => ({
    ...p,
    stock: stockByProduct.get(p.id) ?? 0,
  }));
  const staff = staffRes.data ?? [];
  const customerPicks = buildCustomerPicks(customerRes.data ?? [], orders ?? []);

  // Tìm theo mã đơn / khách hàng / SĐT / ghi chú nội bộ, áp trước khi đếm tab
  // để số trên tab khớp với bảng đang hiển thị (cùng kỹ thuật với kiểm kho).
  const term = q.trim().toLowerCase();
  const matchesQuery = (o: any) =>
    !term ||
    `${o.code} ${o.customers?.name ?? ""} ${o.customers?.phone ?? ""} ${o.note_internal ?? ""}`
      .toLowerCase()
      .includes(term);
  const all = (orders ?? []).filter(matchesQuery);

  const pills = [{ slug: "all", label: "Tất cả" }, ...ALL_ORDER_STATUSES];
  const counts = countOrdersByStatus(all);
  counts.all = all.length;

  const rows = statusFilter === "all" ? all : all.filter((o: any) => o.status === statusFilter);

  const orderProducts = (o: any) => {
    const byProduct = new Map<string, number>();
    for (const it of o.order_items ?? []) {
      const name = it.product_lots?.products?.name ?? "—";
      byProduct.set(name, (byProduct.get(name) ?? 0) + Number(it.quantity));
    }
    return [...byProduct.entries()];
  };
  // Cả export lẫn bảng đều cần products theo từng dòng — tính 1 lần thay vì
  // gọi orderProducts(o) riêng trong mỗi rows.map().
  const rowsWithProducts = rows.map((o: any) => ({ o, products: orderProducts(o) }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <div className="flex items-center gap-3">
          <span className="shrink-0 border-b-2 border-primary px-1 pb-2 text-sm font-medium whitespace-nowrap text-primary">
            Tất cả
          </span>
          <SearchBox
            action="/don-hang"
            hidden={{ status: statusFilter === "all" ? "" : statusFilter }}
            defaultValue={q}
            placeholder="Mã đơn / Khách hàng / SĐT / Ghi chú"
          />
        </div>
        <div className="flex gap-2">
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
              o.shipping_unit ? (SHIPPING_LABEL[o.shipping_unit] ?? o.shipping_unit) : "",
              o.note_internal ?? "",
              o.customers?.name ?? "",
              o.customers?.phone ?? "",
              lineProducts.map(([name, qty]) => `${name} x ${qty}`).join("; "),
              o.total_amount,
              vndate(o.expected_delivery_at),
              vntime(o.created_at),
              vntime(o.updated_at),
              o.status,
            ])}
          />
          <Button asChild>
            <Link href="/ban-hang">Tạo đơn</Link>
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex gap-4 text-sm">
          <span className="border-b-2 border-primary pb-2 font-medium text-primary">Đơn hàng</span>
          <span className="pb-2 text-muted-foreground/50">Cần xử lý</span>
          <span className="pb-2 text-muted-foreground/50">Trễ giao</span>
          <span className="pb-2 text-muted-foreground/50">Vị trí</span>
        </div>
        <div className="flex gap-1 text-muted-foreground/50">
          {UTILITY_ICONS.map((Icon, i) => (
            <button key={i} type="button" disabled className="rounded p-1.5">
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
        {pills.map((p) => (
          <Link
            key={p.slug}
            href={`/don-hang?${new URLSearchParams({
              ...(p.slug === "all" ? {} : { status: p.slug }),
              ...(q ? { q } : {}),
            })}`}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              statusFilter === p.slug
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {p.label} <span className="text-xs text-muted-foreground">{counts[p.slug] ?? 0}</span>
          </Link>
        ))}
      </div>

      <DataTable
        stickyLastColumn
        headers={ORDER_HEADERS}
        rowWrapper={(row, i) => (
          <OrderEditDialog
            key={rowsWithProducts[i].o.id}
            order={rowsWithProducts[i].o}
            items={rowsWithProducts[i].o.order_items ?? []}
            products={products}
            staff={staff}
            customers={customerPicks}
          >
            {row}
          </OrderEditDialog>
        )}
        rows={rowsWithProducts.map(({ o, products: lineProducts }) => {
          return [
            <span key="c" className="font-medium text-primary">
              {o.code}
            </span>,
            o.shipping_unit ? (
              <span key="vc" className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                {SHIPPING_LABEL[o.shipping_unit] ?? o.shipping_unit}
              </span>
            ) : (
              "—"
            ),
            o.note_internal ? (
              <StickyNote key="n" className="h-4 w-4 text-muted-foreground" />
            ) : (
              ""
            ),
            o.customers ? (
              <RowLink key="cu" href={`/khach-hang/${o.customers.id}`} className="text-primary hover:underline">
                {o.customers.name}
              </RowLink>
            ) : (
              "—"
            ),
            o.customers?.phone || <span className="text-destructive">Chưa có SĐT</span>,
            lineProducts.length === 0 ? (
              <span className="text-destructive">Chưa có sản phẩm</span>
            ) : (
              `${lineProducts[0][0]} x ${lineProducts[0][1]}` +
              (lineProducts.length > 1 ? ` +${lineProducts.length - 1}` : "")
            ),
            vnd(o.total_amount),
            vndate(o.expected_delivery_at),
            vntime(o.created_at),
            vntime(o.updated_at),
            <StatusBadge key="s" status={o.status} />,
          ];
        })}
        empty="Chưa có đơn hàng"
      />
    </div>
  );
}
