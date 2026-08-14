import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { StatusSelect } from "@/components/dashboard/StatusSelect";
import { vnd, vndate } from "@/lib/format";
import { DebtFormDialog } from "./DebtFormDialog";
import { setDebtStatus } from "./actions";

const KINDS = [
  { slug: "phai_thu", label: "Phải thu" },
  { slug: "phai_tra", label: "Phải trả" },
] as const;
const KIND_LABEL: Record<string, string> = Object.fromEntries(KINDS.map((k) => [k.slug, k.label]));
const KIND_TABS = [{ slug: "all", label: "Tất cả" }, ...KINDS] as const;
const STATUSES = [
  { slug: "chua_giao_dich", label: "Chưa giao dịch", cls: "bg-muted-foreground" },
  { slug: "thanh_toan_1_phan", label: "Thanh toán 1 phần", cls: "bg-amber-500" },
  { slug: "da_giao_dich", label: "Đã giao dịch", cls: "bg-secondary" },
  { slug: "da_huy", label: "Đã huỷ", cls: "bg-destructive" },
] as const;
const TABS = [{ slug: "all", label: "Tất cả" }, ...STATUSES] as const;

const HEADERS = ["ID", "Đối tác", "Số điện thoại", "Mã đơn hàng", "Tổng công nợ", "Đã trả / thu", "Tạo lúc", "Trạng thái"];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; kind?: string; q?: string }>;
}) {
  const { status: statusFilter = "all", kind: kindFilter = "all", q = "" } = await searchParams;
  const supabase = await createClient();

  const [debts, suppliers, customers] = await Promise.all([
    supabase
      .from("debts")
      .select("*, suppliers(name, phone), customers(name, phone)")
      .order("created_at", { ascending: false }),
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("customers").select("id, name").order("name"),
  ]);

  const term = q.trim().toLowerCase();
  const byKind = (debts.data ?? []).filter((d: any) => kindFilter === "all" || d.kind === kindFilter);
  const all = byKind.filter(
    (d: any) =>
      !term || `${d.suppliers?.name ?? ""} ${d.customers?.name ?? ""}`.toLowerCase().includes(term)
  );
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="shrink-0 text-lg font-semibold">Công nợ</h2>
          <SearchBox
            action="/tai-chinh/cong-no"
            hidden={{
              status: statusFilter === "all" ? "" : statusFilter,
              kind: kindFilter === "all" ? "" : kindFilter,
            }}
            defaultValue={q}
            placeholder="Tên khách hàng / nhà cung cấp"
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <ExportButton
            filename="cong-no"
            headers={HEADERS}
            rows={rows.map((d: any) => [
              d.code,
              d.suppliers?.name ?? d.customers?.name ?? "",
              d.suppliers?.phone ?? d.customers?.phone ?? "",
              d.ref_code ?? "",
              d.total_amount,
              d.paid_amount,
              vndate(d.created_at),
              STATUSES.find((s) => s.slug === d.status)?.label ?? d.status,
            ])}
          />
          <DebtFormDialog suppliers={suppliers.data ?? []} customers={customers.data ?? []} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <FilterPills
          variant="segmented"
          pills={KIND_TABS}
          active={kindFilter}
          href={(slug) =>
            pillHref("/tai-chinh/cong-no", "kind", slug, {
              ...(q ? { q } : {}),
              ...(statusFilter !== "all" ? { status: statusFilter } : {}),
            })
          }
        />
        <FilterPills
          pills={TABS}
          active={statusFilter}
          href={(slug) =>
            pillHref("/tai-chinh/cong-no", "status", slug, {
              ...(q ? { q } : {}),
              ...(kindFilter !== "all" ? { kind: kindFilter } : {}),
            })
          }
          count={(slug) => counts[slug] ?? 0}
        />
      </div>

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
          <span key="p" className="flex items-center gap-1.5">
            {d.suppliers?.name ?? d.customers?.name ?? "—"}
            <span className="text-xs text-muted-foreground">({KIND_LABEL[d.kind] ?? d.kind})</span>
          </span>,
          d.suppliers?.phone ?? d.customers?.phone ?? "—",
          d.ref_code || "—",
          vnd(d.total_amount),
          vnd(d.paid_amount),
          vndate(d.created_at),
          <StatusSelect
            key="s"
            value={d.status}
            options={STATUSES}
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
