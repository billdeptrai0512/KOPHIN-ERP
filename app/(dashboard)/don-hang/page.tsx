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
import { ORDER_STATUSES } from "@/lib/orderStatus";
import { cn } from "@/lib/utils";
import { vnd, vndate } from "@/lib/format";

const SHIPPING_LABEL: Record<string, string> = {
  ghn: "GHN",
  ghtk: "GHTK",
  viettelpost: "Viettel Post",
  self: "Tự giao",
};

const UTILITY_ICONS = [RefreshCw, Calendar, LayoutGrid, List, ArrowUpDown, Filter, Save, Trash2];

const vntime = (d: string | null | undefined) =>
  d
    ? new Date(d).toLocaleString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      })
    : "—";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: statusFilter = "all" } = await searchParams;
  const supabase = await createClient();

  const { data: orders } = await supabase
    .from("orders")
    .select("*, customers(name, phone), order_items(quantity, product_lots(products(name)))")
    .order("created_at", { ascending: false });

  const all = orders ?? [];

  const pills = [
    { slug: "all", label: "Tất cả" },
    ...ORDER_STATUSES.map((s) => ({ slug: s.slug, label: s.label })),
    { slug: "cancelled", label: "Đã huỷ" },
  ];
  const counts: Record<string, number> = {};
  for (const p of pills) counts[p.slug] = 0;
  counts.all = all.length;
  for (const o of all) counts[o.status] = (counts[o.status] ?? 0) + 1;

  const rows = statusFilter === "all" ? all : all.filter((o: any) => o.status === statusFilter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b pb-2">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">
          Tất cả
        </span>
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
            href={p.slug === "all" ? "/don-hang" : `/don-hang?status=${p.slug}`}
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
        headers={[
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
        ]}
        rows={rows.map((o: any) => {
          const byProduct = new Map<string, number>();
          for (const it of o.order_items ?? []) {
            const name = it.product_lots?.products?.name ?? "—";
            byProduct.set(name, (byProduct.get(name) ?? 0) + Number(it.quantity));
          }
          const products = [...byProduct.entries()];

          return [
            <Link key="c" href={`/don-hang/${o.id}`} className="font-medium text-primary hover:underline">
              {o.code}
            </Link>,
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
            o.customers?.name ?? "—",
            o.customers?.phone || <span className="text-destructive">Chưa có SĐT</span>,
            products.length === 0 ? (
              <span className="text-destructive">Chưa có sản phẩm</span>
            ) : (
              `${products[0][0]} x ${products[0][1]}` + (products.length > 1 ? ` +${products.length - 1}` : "")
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
