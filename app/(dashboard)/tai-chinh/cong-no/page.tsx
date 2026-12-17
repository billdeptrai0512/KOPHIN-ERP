import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { CreateButton } from "@/components/dashboard/CreateButton";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { StatusSelect } from "@/components/dashboard/StatusSelect";
import { vnd, vndate } from "@/lib/format";
import { DebtFormDialog } from "./DebtFormDialog";
import { setDebtStatus } from "./actions";
import { DebtTotals } from "./DebtTotals";
import { AutoSubmitForm } from "@/components/dashboard/AutoSubmitForm";
import { BulkSelect, BulkCheckAll, BulkCheckbox } from "@/components/dashboard/BulkSelect";
import { isoDay } from "@/lib/stats";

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
  searchParams: Promise<{ status?: string; kind?: string; q?: string; from?: string; to?: string; partner?: string }>;
}) {
  const { status: statusFilter = "all", kind: kindFilter = "all", q = "", from = "", to = "", partner = "" } =
    await searchParams;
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
  const byKind = (debts.data ?? []).filter((d) => kindFilter === "all" || d.kind === kindFilter);
  // partner = "c:<id>" (khách) hoặc "s:<id>" (nhà cung cấp); ngày so theo giờ VN.
  const [lo, hi] = from && to && from > to ? [to, from] : [from, to]; // chọn ngược thì đổi chỗ
  const all = byKind.filter((d) => {
    const day = isoDay(Date.parse(d.created_at));
    return (
      (!term || `${d.suppliers?.name ?? ""} ${d.customers?.name ?? ""}`.toLowerCase().includes(term)) &&
      (!lo || day >= lo) &&
      (!hi || day <= hi) &&
      (!partner || partner === `c:${d.customer_id}` || partner === `s:${d.supplier_id}`)
    );
  });
  // Giữ các bộ lọc khác khi bấm tab / tìm kiếm / đổi bộ lọc.
  const params = {
    q,
    from,
    to,
    partner,
    status: statusFilter === "all" ? "" : statusFilter,
    kind: kindFilter === "all" ? "" : kindFilter,
  };
  const keep = (...drop: (keyof typeof params)[]) =>
    Object.fromEntries(Object.entries(params).filter(([k, v]) => v && !drop.includes(k as keyof typeof params)));
  const counts: Record<string, number> = { all: all.length };
  for (const s of STATUSES) counts[s.slug] = 0;
  for (const d of all) counts[d.status] = (counts[d.status] ?? 0) + 1;
  const rows = statusFilter === "all" ? all : all.filter((d) => d.status === statusFilter);

  // Công nợ đã huỷ không còn là nghĩa vụ nên không cộng vào tổng; còn lại tính
  // phần chưa tất toán (tổng - đã trả/thu), khớp 2 số ở chân bảng Pancake.
  let receivable = 0;
  let payable = 0;
  const outstanding: Record<string, { kind: string; amount: number }> = {};
  for (const d of rows) {
    if (d.status === "da_huy") continue;
    const amount = Number(d.total_amount) - Number(d.paid_amount);
    outstanding[d.id] = { kind: d.kind, amount };
    if (d.kind === "phai_thu") receivable += amount;
    else payable += amount;
  }
  const rowIds = rows.map((d) => d.id as string);

  return (
    <BulkSelect>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 max-md:-mx-3 max-md:-mt-3 max-md:border-b max-md:bg-card max-md:p-3 max-md:[&_form]:flex-1 max-md:[&_input]:h-11">
          <div className="flex items-center gap-3 max-md:contents">
            <h2 className="shrink-0 text-lg font-semibold max-md:hidden">Công nợ</h2>
            <SearchBox
              action="/tai-chinh/cong-no"
              hidden={keep("q")}
              defaultValue={q}
              placeholder="Tên khách hàng / nhà cung cấp"
            />
          </div>
          <div className="flex gap-2 max-md:contents">
            <Button variant="outline" disabled className="max-md:hidden">
              Nhập
            </Button>
            <ExportButton
              className="max-md:order-3 max-md:h-10 max-md:basis-full"
              filename="cong-no"
              headers={HEADERS}
              rows={rows.map((d) => [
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
            <DebtFormDialog suppliers={suppliers.data ?? []} customers={customers.data ?? []}>
              <CreateButton label="+ Tạo công nợ" />
            </DebtFormDialog>
          </div>
        </div>

        <AutoSubmitForm action="/tai-chinh/cong-no" hidden={keep("from", "to", "partner")} className="flex flex-wrap items-center gap-2 text-sm">
          <Input type="date" name="from" aria-label="Từ ngày" defaultValue={from} className="h-9 w-32 px-2 max-md:flex-1" />
          <span className="text-muted-foreground">–</span>
          <Input type="date" name="to" aria-label="Đến ngày" defaultValue={to} className="h-9 w-32 px-2 max-md:flex-1" />
          <select name="partner" aria-label="Đối tác" defaultValue={partner} className="h-9 rounded-lg border bg-muted px-2 max-md:w-full md:w-56">
            <option value="">Tất cả đối tác</option>
            <optgroup label="Khách hàng">
              {(customers.data ?? []).map((c) => (
                <option key={c.id} value={`c:${c.id}`}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Nhà cung cấp">
              {(suppliers.data ?? []).map((s) => (
                <option key={s.id} value={`s:${s.id}`}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          </select>
        </AutoSubmitForm>

        <DebtTotals receivable={receivable} payable={payable} outstanding={outstanding} />

        <div className="flex flex-wrap items-center gap-2">
          <FilterPills
            variant="segmented"
            pills={KIND_TABS}
            active={kindFilter}
            href={(slug) => pillHref("/tai-chinh/cong-no", "kind", slug, keep("kind"))}
          />
          <FilterPills
            pills={TABS}
            active={statusFilter}
            href={(slug) => pillHref("/tai-chinh/cong-no", "status", slug, keep("status"))}
            count={(slug) => counts[slug] ?? 0}
          />
        </div>

        <DataTable
          mobileHide={["ID", "Số điện thoại", "Mã đơn hàng", "Đã trả / thu", "Tạo lúc"]}
          headers={[<BulkCheckAll key="all" ids={rowIds} />, ...HEADERS]}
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
          rows={rows.map((d) => [
            <BulkCheckbox key="sel" id={d.id} />,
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
      </div>
    </BulkSelect>
  );
}
