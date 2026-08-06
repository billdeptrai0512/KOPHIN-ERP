import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/dashboard/DataTable";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { RowLink } from "@/components/dashboard/RowLink";
import { cn } from "@/lib/utils";
import { num, vnd, vndate, vntime } from "@/lib/format";
import { CustomerFormDialog } from "./CustomerFormDialog";

const TYPES = [
  { slug: "all", label: "Tất cả" },
  { slug: "ban_si", label: "Bán sỉ" },
  { slug: "ban_le", label: "Bán lẻ" },
] as const;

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
  searchParams: Promise<{ type?: string; q?: string }>;
}) {
  const { type: typeFilter = "all", q = "" } = await searchParams;
  const supabase = await createClient();

  const [customers, orders, staffRes] = await Promise.all([
    supabase.from("customers").select("*").order("created_at", { ascending: false }),
    supabase.from("orders").select("customer_id, status, total_amount, order_date"),
    supabase.from("v_staff").select("id, email").order("email"),
  ]);

  const staff = staffRes.data ?? [];
  const staffEmail = new Map(staff.map((s) => [s.id, s.email]));

  // Gộp đơn theo khách 1 lượt: số đơn, đơn đã giao, tổng đã chi, lần mua cuối.
  type Agg = { orders: number; received: number; spent: number; last: string | null };
  const byCustomer = new Map<string, Agg>();
  for (const o of orders.data ?? []) {
    if (o.status === "cancelled") continue;
    const a = byCustomer.get(o.customer_id) ?? { orders: 0, received: 0, spent: 0, last: null };
    a.orders++;
    if (o.status === "shipped") a.received++;
    a.spent += Number(o.total_amount);
    if (!a.last || o.order_date > a.last) a.last = o.order_date;
    byCustomer.set(o.customer_id, a);
  }

  const term = q.trim().toLowerCase();
  const all = (customers.data ?? []).filter(
    (c: any) => !term || `${c.name} ${c.phone ?? ""} ${c.email ?? ""}`.toLowerCase().includes(term)
  );

  const counts: Record<string, number> = { all: all.length, ban_si: 0, ban_le: 0 };
  for (const c of all) counts[c.customer_type] = (counts[c.customer_type] ?? 0) + 1;

  const rows = (typeFilter === "all" ? all : all.filter((c: any) => c.customer_type === typeFilter)).map(
    (c: any) => ({ ...c, agg: byCustomer.get(c.id) ?? { orders: 0, received: 0, spent: 0, last: null } })
  );

  const levels = [...new Set((customers.data ?? []).map((c: any) => c.level).filter(Boolean))] as string[];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex w-fit shrink-0 gap-1 rounded-lg bg-muted p-1 whitespace-nowrap">
            {TYPES.map((t) => (
              <Link
                key={t.slug}
                href={`/khach-hang?${new URLSearchParams({
                  ...(t.slug === "all" ? {} : { type: t.slug }),
                  ...(q ? { q } : {}),
                })}`}
                className={cn(
                  "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                  typeFilter === t.slug
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t.label} <span className="text-xs text-muted-foreground">{counts[t.slug] ?? 0}</span>
              </Link>
            ))}
          </div>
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
              c.status === "active" ? "Đang hoạt động" : "Ngừng hoạt động",
              c.level ?? "",
              staffEmail.get(c.assigned_staff_id ?? "") ?? "",
              vndate(c.birthday),
              c.agg.orders,
              c.agg.received,
              c.agg.spent,
              vndate(c.agg.last),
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
          <CustomerFormDialog key={rows[i].id} customer={rows[i]} staff={staff} levels={levels}>
            {row}
          </CustomerFormDialog>
        )}
        rows={rows.map((c: any) => [
          <RowLink key="n" href={`/khach-hang/${c.id}`} className="font-medium text-primary hover:underline">
            {c.name}
          </RowLink>,
          <Badge
            key="s"
            variant="outline"
            className={c.status === "active" ? "text-secondary" : "text-muted-foreground"}
          >
            {c.status === "active" ? "Đang hoạt động" : "Ngừng hoạt động"}
          </Badge>,
          c.level || "—",
          staffEmail.get(c.assigned_staff_id ?? "") ?? "—",
          vndate(c.birthday),
          num(c.agg.orders),
          num(c.agg.received),
          vnd(c.agg.spent),
          vndate(c.agg.last),
          c.created_by ?? "—",
          "—",
          vntime(c.created_at),
        ])}
        empty="Chưa có khách hàng"
      />
    </div>
  );
}
