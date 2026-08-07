import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { vnd, vndate } from "@/lib/format";
import { DebtFormDialog } from "./DebtFormDialog";
import { setDebtStatus } from "./actions";

const KIND_LABEL: Record<string, string> = { phai_tra: "Phải trả", phai_thu: "Phải thu" };
const STATUSES = [
  { slug: "chua_giao_dich", label: "Chưa giao dịch", cls: "bg-muted-foreground" },
  { slug: "thanh_toan_1_phan", label: "Thanh toán 1 phần", cls: "bg-amber-500" },
  { slug: "da_giao_dich", label: "Đã giao dịch", cls: "bg-secondary" },
  { slug: "da_huy", label: "Đã huỷ", cls: "bg-destructive" },
] as const;
const STATUS_LABEL: Record<string, string> = Object.fromEntries(STATUSES.map((s) => [s.slug, s.label]));
const STATUS_OPTIONS: StatusOption[] = STATUSES.map((s) => ({ value: s.slug, label: s.label, cls: s.cls }));
const TABS = [{ slug: "all", label: "Tất cả" }, ...STATUSES] as const;

const HEADERS = [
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
];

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
  const counts: Record<string, number> = { all: all.length };
  for (const s of STATUSES) counts[s.slug] = 0;
  for (const d of all) counts[d.status] = (counts[d.status] ?? 0) + 1;
  const rows = statusFilter === "all" ? all : all.filter((d: any) => d.status === statusFilter);

  // Công nợ đã huỷ không còn là nghĩa vụ nên không cộng vào tổng; còn lại tính
  // phần chưa tất toán (tổng - đã trả/thu), khớp 2 số ở chân bảng Pancake.
  let receivable = 0;
  let payable = 0;
  for (const d of rows) {
    if (d.status === "da_huy") continue;
    const outstanding = Number(d.total_amount) - Number(d.paid_amount);
    if (d.kind === "phai_thu") receivable += outstanding;
    else payable += outstanding;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Công nợ</h2>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <ExportButton
            filename="cong-no"
            headers={HEADERS}
            rows={rows.map((d: any) => [
              d.code,
              d.name,
              d.description ?? "",
              d.ref_code ?? "",
              KIND_LABEL[d.kind] ?? d.kind,
              "",
              vndate(d.due_date),
              d.total_amount,
              d.paid_amount,
              d.suppliers?.name ?? "",
              d.suppliers?.phone ?? d.customers?.phone ?? "",
              d.customers?.name ?? "",
              d.created_by ?? "",
              STATUS_LABEL[d.status] ?? d.status,
            ])}
          />
          <DebtFormDialog suppliers={suppliers.data ?? []} customers={customers.data ?? []} />
        </div>
      </div>

      <FilterPills
        pills={TABS}
        active={statusFilter}
        href={(slug) => pillHref("/tai-chinh/cong-no", "status", slug)}
        count={(slug) => counts[slug] ?? 0}
      />

      <DataTable
        headers={HEADERS}
        rowWrapper={(row, i) => (
          <DebtFormDialog
            key={rows[i].id}
            suppliers={suppliers.data ?? []}
            customers={customers.data ?? []}
            debt={rows[i]}
          >
            {row}
          </DebtFormDialog>
        )}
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
          <StatusSelect
            key="s"
            value={d.status}
            options={STATUS_OPTIONS}
            action={setDebtStatus.bind(null, d.id)}
          />,
        ])}
        empty="Trống"
      />

      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm">
        <span>
          Tổng công nợ phải thu: <span className="font-medium text-secondary">{vnd(receivable)}</span>
        </span>
        <span>
          Tổng công nợ phải trả: <span className="font-medium text-destructive">{vnd(payable)}</span>
        </span>
      </div>
    </div>
  );
}
