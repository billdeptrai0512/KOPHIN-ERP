import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { vnd, vndate } from "@/lib/format";
import { DebtFormDialog } from "./DebtFormDialog";

const KIND_LABEL: Record<string, string> = { phai_tra: "Phải trả", phai_thu: "Phải thu" };
const STATUS_LABEL: Record<string, string> = {
  chua_giao_dich: "Chưa giao dịch",
  thanh_toan_1_phan: "Thanh toán 1 phần",
  da_giao_dich: "Đã giao dịch",
  da_huy: "Đã huỷ",
};
const STATUS_CLASS: Record<string, string> = {
  chua_giao_dich: "text-muted-foreground",
  thanh_toan_1_phan: "text-secondary",
  da_giao_dich: "text-secondary",
  da_huy: "text-destructive",
};
const TABS = [
  { slug: "all", label: "Tất cả" },
  { slug: "chua_giao_dich", label: "Chưa giao dịch" },
  { slug: "thanh_toan_1_phan", label: "Thanh toán 1 phần" },
  { slug: "da_giao_dich", label: "Đã giao dịch" },
  { slug: "da_huy", label: "Đã huỷ" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: statusFilter = "all" } = await searchParams;
  const supabase = await createClient();

  const [debts, suppliers, customers] = await Promise.all([
    supabase
      .from("debts")
      .select("*, suppliers(name, phone), customers(name, phone)")
      .order("created_at", { ascending: false }),
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("customers").select("id, name").order("name"),
  ]);

  const all = debts.data ?? [];
  const counts: Record<string, number> = { all: all.length, chua_giao_dich: 0, thanh_toan_1_phan: 0, da_giao_dich: 0, da_huy: 0 };
  for (const d of all) counts[d.status] = (counts[d.status] ?? 0) + 1;
  const rows = statusFilter === "all" ? all : all.filter((d: any) => d.status === statusFilter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Công nợ</h2>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <Button variant="outline" disabled>
            Xuất
          </Button>
          <DebtFormDialog suppliers={suppliers.data ?? []} customers={customers.data ?? []} />
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.slug}
            href={t.slug === "all" ? "/tai-chinh/cong-no" : `/tai-chinh/cong-no?status=${t.slug}`}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              statusFilter === t.slug ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label} <span className="text-xs text-muted-foreground">{counts[t.slug] ?? 0}</span>
          </Link>
        ))}
      </div>

      <DataTable
        headers={[
          "ID",
          "Tên",
          "Mô tả",
          "Mã đơn hàng / Mã phiếu nhập",
          "Loại công nợ",
          "Link public",
          "Ngày đến hạn",
          "Tổng công nợ",
          "Đã trả / thu",
          "Nhà cung cấp",
          "Số điện thoại",
          "Khách hàng",
          "Người tạo",
          "Trạng thái",
        ]}
        rows={rows.map((d: any) => [
          <span key="c" className="font-medium text-primary">
            {d.code}
          </span>,
          d.name,
          d.description || "—",
          d.ref_code || "—",
          KIND_LABEL[d.kind] ?? d.kind,
          "—",
          vndate(d.due_date),
          vnd(d.total_amount),
          vnd(d.paid_amount),
          d.suppliers?.name ?? "—",
          d.suppliers?.phone ?? d.customers?.phone ?? "—",
          d.customers?.name ?? "—",
          d.created_by ?? "—",
          <Badge key="s" variant="outline" className={STATUS_CLASS[d.status] ?? "text-muted-foreground"}>
            {STATUS_LABEL[d.status] ?? d.status}
          </Badge>,
        ])}
        empty="Trống"
      />
    </div>
  );
}
