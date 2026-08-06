import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/dashboard/DataTable";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { buildCustomerPicks, customerLevels } from "@/lib/customer-picks";
import { num, vnd, vndate, vntime } from "@/lib/format";
import { CustomerFormDialog } from "./CustomerFormDialog";
import { CustomerDetailDialog } from "./CustomerDetailDialog";

const TYPES = [
  { slug: "all", label: "Tất cả" },
  { slug: "ban_si", label: "Bán sỉ" },
  { slug: "ban_le", label: "Bán lẻ" },
] as const;

const statusLabel = (s: string) => (s === "active" ? "Đang hoạt động" : "Ngừng hoạt động");

const HEADERS = [
  "Tên khách hàng",
  "Trạng thái",
  "Cấp độ khách hàng",
  "Phân công cho",
  "Ngày sinh",
  "Số đơn",
  "Đã nhận",
  "Số tiền đã chi",
  "Lần mua cuối",
  "Nhân viên tạo",
  "Đơn hoàn",
  "Thời gian tạo",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; q?: string; customer?: string }>;
}) {
  const { type: typeFilter = "all", q = "", customer: openId = "" } = await searchParams;
  const supabase = await createClient();

  const [customers, orders, staffRes] = await Promise.all([
    supabase.from("customers").select("*").order("created_at", { ascending: false }),
    supabase.from("orders").select("customer_id, status, total_amount, order_date"),
    supabase.from("v_staff").select("id, email").order("email"),
  ]);

  const staff = staffRes.data ?? [];
  const staffEmail = new Map(staff.map((s) => [s.id, s.email]));

  // Gộp đơn theo khách: dùng chung bộ đếm với thẻ khách trong form bán hàng
  // (buildCustomerPicks) để hai màn không đếm lệch nhau.
  const statsById = new Map(
    buildCustomerPicks(customers.data ?? [], orders.data ?? []).map((p) => [p.id, p.stats])
  );

  const term = q.trim().toLowerCase();
  const all = (customers.data ?? []).filter(
    (c: any) => !term || `${c.name} ${c.phone ?? ""} ${c.email ?? ""}`.toLowerCase().includes(term)
  );

  const counts: Record<string, number> = { all: all.length, ban_si: 0, ban_le: 0 };
  for (const c of all) counts[c.customer_type] = (counts[c.customer_type] ?? 0) + 1;

  const rows = (typeFilter === "all" ? all : all.filter((c: any) => c.customer_type === typeFilter)).map(
    (c: any) => ({ ...c, agg: statsById.get(c.id)! })
  );

  const levels = customerLevels(customers.data ?? []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <FilterPills
            variant="segmented"
            pills={TYPES}
            active={typeFilter}
            href={(slug) => pillHref("/khach-hang", "type", slug, q ? { q } : {})}
            count={(slug) => counts[slug] ?? 0}
          />
          <SearchBox
            action="/khach-hang"
            hidden={{ type: typeFilter === "all" ? "" : typeFilter }}
            defaultValue={q}
            placeholder="Tên / SĐT / Email"
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <ExportButton
            filename="khach-hang"
            headers={HEADERS}
            rows={rows.map((c: any) => [
              c.name,
              statusLabel(c.status),
              c.level ?? "",
              staffEmail.get(c.assigned_staff_id ?? "") ?? "",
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
        </div>
      </div>

      {/* ponytail: cột "Đơn hoàn" chưa có nguồn — orders.status dừng ở
          'shipped', chưa có luồng trả hàng (xem 0023). */}
      <DataTable
        stickyLastColumn
        headers={HEADERS}
        rowWrapper={(row, i) => (
          <CustomerDetailDialog
            key={rows[i].id}
            customer={rows[i]}
            staff={staff}
            levels={levels}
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
          staffEmail.get(c.assigned_staff_id ?? "") ?? "—",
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
    </div>
  );
}
