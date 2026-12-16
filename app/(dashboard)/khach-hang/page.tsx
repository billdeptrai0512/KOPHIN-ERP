import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/dashboard/DataTable";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { SortSelect } from "@/components/dashboard/SortSelect";
import { ColumnVisibilityMenu } from "@/components/dashboard/ColumnVisibilityMenu";
import { buildCustomerPicks, customerLevels } from "@/lib/customer-picks";
import { num, vnd, vndate, vntime } from "@/lib/format";
import { CustomerFormDialog } from "./CustomerFormDialog";
import { CustomerDetailDialog } from "./CustomerDetailDialog";
import { CustomerFilters } from "./CustomerFilters";

const statusLabel = (s: string) => (s === "active" ? "Đang hoạt động" : "Ngừng hoạt động");

const SORTS = [
  { value: "created_desc", label: "Mới tạo trước" },
  { value: "name_asc", label: "Tên A → Z" },
] as const;

// key rỗng ("") = cột luôn hiện, không cho tắt trong ColumnVisibilityMenu.
const COLUMNS = [
  { key: "", label: "Tên khách hàng" },
  { key: "status", label: "Trạng thái" },
  { key: "level", label: "Cấp độ khách hàng" },
  { key: "debt", label: "Công nợ" },
  { key: "phone", label: "Số điện thoại" },
  { key: "birthday", label: "Ngày sinh" },
  { key: "orders", label: "Số đơn" },
  { key: "success", label: "Đã nhận" },
  { key: "spent", label: "Số tiền đã chi" },
  { key: "last_order", label: "Lần mua cuối" },
  { key: "created_by", label: "Nhân viên tạo" },
  { key: "returned", label: "Đơn hoàn" },
  { key: "created_at", label: "Thời gian tạo" },
] as const;
const HEADERS = COLUMNS.map((c) => c.label);
const COLUMN_KEYS = COLUMNS.map((c) => c.key);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; q?: string; customer?: string; sort?: string }>;
}) {
  const { type: typeFilter = "all", q = "", customer: openId = "", sort = SORTS[0].value } = await searchParams;
  const supabase = await createClient();

  const [customers, orders, staffRes, debtsRes] = await Promise.all([
    supabase.from("customers").select("*").order("created_at", { ascending: false }),
    supabase.from("orders").select("customer_id, status, total_amount, order_date"),
    supabase.from("v_staff").select("id, email").order("email"),
    // Công nợ phải thu chưa tất toán — cùng cách tính với "Nợ cần trả hiện
    // tại" bên /san-pham/nha-cung-cap, đổi phía nhà cung cấp thành khách hàng.
    supabase.from("debts").select("customer_id, total_amount, paid_amount, status").eq("kind", "phai_thu"),
  ]);

  const staff = staffRes.data ?? [];

  const receivableByCustomer = new Map<string, number>();
  for (const d of debtsRes.data ?? []) {
    if (!d.customer_id || d.status === "da_huy") continue;
    const outstanding = Number(d.total_amount ?? 0) - Number(d.paid_amount ?? 0);
    receivableByCustomer.set(d.customer_id, (receivableByCustomer.get(d.customer_id) ?? 0) + outstanding);
  }

  // Gộp đơn theo khách: dùng chung bộ đếm với thẻ khách trong form bán hàng
  // (buildCustomerPicks) để hai màn không đếm lệch nhau.
  const statsById = new Map(
    buildCustomerPicks(customers.data ?? [], orders.data ?? []).map((p) => [p.id, p.stats])
  );

  const term = q.trim().toLowerCase();
  const all = (customers.data ?? []).filter(
    (c: any) =>
      !term || `${c.name} ${c.phone ?? ""} ${c.email ?? ""} ${c.address ?? ""}`.toLowerCase().includes(term)
  );

  const rows = (typeFilter === "all" ? all : all.filter((c: any) => c.customer_type === typeFilter)).map(
    (c: any) => ({ ...c, agg: statsById.get(c.id)! })
  );
  if (sort === "name_asc") rows.sort((a: any, b: any) => a.name.localeCompare(b.name, "vi"));

  const levels = customerLevels(customers.data ?? []);

  return (
    <div className="space-y-3">
      {/* Cùng bố cục với /don-hang: dải trắng ô tìm + (mobile) nút tạo, rồi hàng Xuất / Tạo / Lọc. */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 max-md:-mx-3 max-md:-mt-3 max-md:bg-card max-md:p-3">
        <div className="flex flex-1 items-center gap-3 max-md:w-full max-md:gap-2 [&>form]:flex-1 md:[&>form]:max-w-md max-md:[&_input]:h-11">
          <SearchBox
            action="/khach-hang"
            hidden={{ type: typeFilter === "all" ? "" : typeFilter, sort: sort === SORTS[0].value ? "" : sort }}
            defaultValue={q}
            placeholder="Tên / SĐT / Email / Địa chỉ"
          />
          <div className="max-md:hidden">
            <SortSelect options={SORTS} />
          </div>
          <CustomerFormDialog staff={staff} levels={levels} compact />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <div className="flex gap-2 max-md:w-full max-md:[&>*]:h-10 max-md:[&>button]:flex-1 max-md:[&>button]:bg-card">
          <Button variant="outline" disabled className="max-md:hidden">
            Nhập
          </Button>
          <div className="max-md:hidden">
            <ColumnVisibilityMenu tableId="khach-hang" columns={COLUMNS.filter((c) => c.key)} />
          </div>
          <ExportButton
            filename="khach-hang"
            headers={HEADERS}
            rows={rows.map((c: any) => [
              c.name,
              statusLabel(c.status),
              c.level ?? "",
              receivableByCustomer.get(c.id) ?? 0,
              c.phone ?? "",
              vndate(c.birthday),
              c.agg.orders,
              c.agg.success,
              c.agg.spentAll,
              vndate(c.agg.lastOrderDate),
              c.created_by ?? "",
              "",
              vntime(c.created_at),
            ])}
          />
          <CustomerFormDialog staff={staff} levels={levels} />
          <CustomerFilters type={typeFilter === "all" ? "" : typeFilter} q={q} sort={sort === SORTS[0].value ? "" : sort} />
        </div>
      </div>

      {/* ponytail: cột "Đơn hoàn" chưa có nguồn — orders.status dừng ở
          'shipped', chưa có luồng trả hàng (xem 0023). */}
      <DataTable
        mobileHide={[
          "Cấp độ khách hàng",
          "Ngày sinh",
          "Đã nhận",
          "Nhân viên tạo",
          "Đơn hoàn",
          "Thời gian tạo",
        ]}
        stickyFirstColumn
        tableId="khach-hang"
        columnKeys={COLUMN_KEYS}
        headers={HEADERS}
        rowWrapper={(row, i) => (
          <CustomerDetailDialog
            key={rows[i].id}
            customer={rows[i]}
            staff={staff}
            defaultOpen={rows[i].id === openId}
          >
            {row}
          </CustomerDetailDialog>
        )}
        rows={rows.map((c: any) => [
          <span key="n" className="font-medium text-primary">
            {c.name}
          </span>,
          <Badge
            key="s"
            variant="outline"
            className={c.status === "active" ? "text-secondary" : "text-muted-foreground"}
          >
            {statusLabel(c.status)}
          </Badge>,
          c.level || "—",
          <span key="debt" className={receivableByCustomer.get(c.id) ? "text-destructive" : undefined}>
            {vnd(receivableByCustomer.get(c.id) ?? 0)}
          </span>,
          c.phone || "—",
          vndate(c.birthday),
          num(c.agg.orders),
          num(c.agg.success),
          vnd(c.agg.spentAll),
          vndate(c.agg.lastOrderDate),
          c.created_by ?? "—",
          "—",
          vntime(c.created_at),
        ])}
        empty="Chưa có khách hàng"
      />

      <div className="rounded-xl border bg-card px-4 py-2.5 text-sm text-muted-foreground">
        Tổng công nợ:{" "}
        <span className="font-medium text-foreground">
          {vnd(rows.reduce((sum: number, c: any) => sum + (receivableByCustomer.get(c.id) ?? 0), 0))}
        </span>
      </div>
    </div>
  );
}
