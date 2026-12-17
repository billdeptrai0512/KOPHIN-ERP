import { DateFilter } from "@/components/dashboard/DateFilter";
import { dayParam, inDateRange, keepParams } from "@/lib/date-range";
import { RefreshCw, Calendar, LayoutGrid, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/dashboard/DataTable";
import { CreateButton } from "@/components/dashboard/CreateButton";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { FilterPills, pillHref } from "@/components/dashboard/FilterPills";
import { StatusSelect, type StatusOption } from "@/components/dashboard/StatusSelect";
import { vnd, vntime, vndate } from "@/lib/format";
import { PaymentFormDialog } from "./PaymentFormDialog";
import { setPaymentStatus } from "./actions";
import { UtilityIcons } from "@/components/dashboard/UtilityIcons";

const METHOD_LABEL: Record<string, string> = {
  cash: "Tiền mặt",
  bank_transfer: "Chuyển khoản",
};

const STATUS_LABEL: Record<string, string> = {
  nhap: "Mới",
  hoan_thanh: "Hoàn thành",
  da_huy: "Huỷ phiếu",
  da_xoa: "Xoá phiếu",
};

// "Duyệt thu"/"Duyệt chi" không phải trạng thái riêng mà là phiếu đã hoàn
// thành lọc theo direction — xem 0023.
const TABS = [
  { slug: "all", label: "Tất cả" },
  { slug: "nhap", label: "Mới" },
  { slug: "da_thu", label: "Duyệt thu" },
  { slug: "da_chi", label: "Duyệt chi" },
  { slug: "da_huy", label: "Huỷ phiếu" },
  { slug: "da_xoa", label: "Xoá phiếu" },
] as const;

const UTILITY_ICONS = [RefreshCw, Calendar, LayoutGrid, Filter];

const HEADERS = [
  "ID",
  "Mô tả",
  "Tạo bởi",
  "Thẻ",
  "Số tiền",
  "Hình thức thanh toán",
  "Tạo lúc",
  "Hiệu lực lúc",
  "Trạng thái",
];

// Phiếu hoàn thành hiện thẳng "Đã thu"/"Đã chi" theo direction thay vì
// "Hoàn thành" chung chung, giống cột Trạng thái của Pancake.
const statusOptions = (direction: string): StatusOption[] => [
  { slug: "nhap", label: "Mới", cls: "bg-muted-foreground" },
  {
    slug: "hoan_thanh",
    label: direction === "thu" ? "Duyệt thu" : "Duyệt chi",
    cls: direction === "thu" ? "bg-secondary" : "bg-amber-500",
  },
  { slug: "da_huy", label: "Huỷ phiếu", cls: "bg-destructive" },
  { slug: "da_xoa", label: "Xoá phiếu", cls: "bg-muted-foreground" },
];

const matchesTab = (p: any, slug: string) =>
  slug === "all" ||
  (slug === "da_thu" && p.status === "hoan_thanh" && p.direction === "thu") ||
  (slug === "da_chi" && p.status === "hoan_thanh" && p.direction === "chi") ||
  p.status === slug;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; from?: string; to?: string }>;
}) {
  const { status: statusFilter = "all", q = "", from: rawFrom, to: rawTo } = await searchParams;
  const from = dayParam(rawFrom), to = dayParam(rawTo);
  const supabase = await createClient();

  const [payments, customers, orders] = await Promise.all([
    supabase
      .from("payments")
      .select("*, customers(name), orders(code)")
      .order("paid_at", { ascending: false }),
    supabase.from("customers").select("id, name").order("name"),
    supabase.from("orders").select("id, code").order("created_at", { ascending: false }),
  ]);

  const term = q.trim().toLowerCase();
  const all = (payments.data ?? []).filter(
    (p) =>
      inDateRange(p.created_at, from, to) &&
      (!term ||
        `${p.code} ${p.note ?? ""} ${p.customers?.name ?? ""} ${p.orders?.code ?? ""}`
          .toLowerCase()
          .includes(term))
  );

  const counts: Record<string, number> = {};
  for (const t of TABS) counts[t.slug] = 0;
  for (const p of all) for (const t of TABS) if (matchesTab(p, t.slug)) counts[t.slug]++;

  const rows = all.filter((p) => matchesTab(p, statusFilter));

  // Chỉ phiếu đã hoàn thành mới vào sổ quỹ — nháp/huỷ/xoá không động tới tiền.
  let thu = 0;
  let chi = 0;
  for (const p of rows) {
    if (p.status !== "hoan_thanh") continue;
    if (p.direction === "thu") thu += Number(p.amount);
    else chi += Number(p.amount);
  }
  // ponytail: chưa có sổ quỹ/kỳ kế toán nên số dư đầu kỳ luôn 0 — tồn cuối kỳ
  // hiện bằng đúng (tổng thu - tổng chi) của các phiếu đang lọc.
  const openingBalance = 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 max-md:-mx-3 max-md:-mt-3 max-md:border-b max-md:bg-card max-md:p-3 max-md:[&_form]:flex-1 max-md:[&_input]:h-11">
        <div className="flex items-center gap-3 max-md:contents">
          <SearchBox
            action="/tai-chinh/thu-chi"
            hidden={{ status: statusFilter === "all" ? "" : statusFilter, from, to }}
            defaultValue={q}
            placeholder="Mã phiếu / Mô tả / Khách hàng"
          />
        </div>
        <div className="flex gap-2 max-md:contents">
          <Button variant="outline" disabled className="max-md:hidden">
            Nhập
          </Button>
          <ExportButton
            className="max-md:order-3 max-md:h-10 max-md:grow max-md:basis-[calc(100%-3.5rem)]"
            filename="thu-chi"
            headers={HEADERS}
            rows={rows.map((p) => [
              p.code,
              p.note ?? "",
              p.created_by ?? "",
              (p.tags ?? []).join("; "),
              (p.direction === "chi" ? "-" : "") + p.amount,
              METHOD_LABEL[p.method ?? ""] ?? p.method ?? "",
              vntime(p.created_at),
              vndate(p.paid_at),
              STATUS_LABEL[p.status] ?? p.status,
            ])}
          />
          <DateFilter path="/tai-chinh/thu-chi" params={keepParams({ q, status: statusFilter === "all" ? "" : statusFilter })} from={from} to={to} />
          <PaymentFormDialog customers={customers.data ?? []} orders={orders.data ?? []}>
            <CreateButton label="Tạo thu chi" />
          </PaymentFormDialog>
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2 max-md:hidden">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">
          Thu chi
        </span>
        <UtilityIcons icons={UTILITY_ICONS} />
      </div>

      <FilterPills
        pills={TABS}
        active={statusFilter}
        href={(slug) => pillHref("/tai-chinh/thu-chi", "status", slug, keepParams({ q, from, to }))}
        count={(slug) => counts[slug] ?? 0}
      />

      <DataTable
        headers={HEADERS}
        rowWrapper={(row, i) => (
          <PaymentFormDialog
            key={rows[i].id}
            customers={customers.data ?? []}
            orders={orders.data ?? []}
            payment={rows[i]}
          >
            {row}
          </PaymentFormDialog>
        )}
        rows={rows.map((p) => [
          <span key="c" className="font-medium text-primary">
            {p.code}
          </span>,
          p.note || p.orders?.code || p.customers?.name || "—",
          p.created_by ?? "—",
          (p.tags ?? []).length ? (
            <span key="t" className="flex flex-wrap gap-1">
              {(p.tags as string[]).map((t) => (
                <Badge key={t} variant="outline">
                  {t}
                </Badge>
              ))}
            </span>
          ) : (
            "—"
          ),
          <span key="a" className={p.direction === "thu" ? "text-secondary" : "text-destructive"}>
            {p.direction === "chi" ? `-${vnd(p.amount)}` : vnd(p.amount)}
          </span>,
          METHOD_LABEL[p.method ?? ""] ?? p.method ?? "—",
          vntime(p.created_at),
          vndate(p.paid_at),
          <StatusSelect
            key="s"
            value={p.status}
            options={statusOptions(p.direction)}
            action={setPaymentStatus.bind(null, p.id)}
          />,
        ])}
        empty="Chưa có phiếu thu chi"
      />

      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm">
        <span>
          Số dư đầu kỳ: <span className="font-medium">{vnd(openingBalance)}</span>
        </span>
        <span>
          Tổng thu: <span className="font-medium text-secondary">{vnd(thu)}</span>
        </span>
        <span>
          Tổng chi: <span className="font-medium text-destructive">{vnd(chi)}</span>
        </span>
        <span>
          Tồn cuối kỳ: <span className="font-medium">{vnd(openingBalance + thu - chi)}</span>
        </span>
      </div>
    </div>
  );
}
