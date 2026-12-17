import Link from "next/link";
import { Star, Tag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { cn } from "@/lib/utils";
import { vnd } from "@/lib/format";
import { SupplierFormDialog } from "./SupplierFormDialog";
import { SupplierDetailDialog } from "./SupplierDetailDialog";

const TYPE_LABEL: Record<string, string> = {
  san_pham: "Sản phẩm",
  npl: "Nguyên phụ liệu",
};

const HEADERS = [
  "Tên nhà cung cấp",
  "Mã nhà cung cấp",
  "Loại nhà cung cấp",
  "SĐT",
  "Địa chỉ",
  "Thẻ",
  "Mô tả",
  "Nợ cần trả hiện tại",
  "Tổng mua",
];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status: statusFilter = "all", q = "" } = await searchParams;
  const supabase = await createClient();

  const [suppliersRes, materialLotsRes, receiptLinesRes, debtsRes] = await Promise.all([
    supabase.from("suppliers").select("*").order("name"),
    supabase.from("material_lots").select("supplier_id, quantity_received, unit_cost"),
    supabase
      .from("product_receipt_lines")
      .select("quantity, unit_cost, product_receipts!inner(supplier_id)"),
    // Công nợ phải trả chưa tất toán. Phiếu đã huỷ không còn là nợ.
    supabase.from("debts").select("supplier_id, total_amount, paid_amount, status").eq("kind", "phai_tra"),
  ]);

  const suppliers = suppliersRes.data ?? [];

  // "Tổng mua" gộp cả hai đường nhập hàng: lô NPL (material_lots) và phiếu
  // nhập thành phẩm — cùng một nhà cung cấp có thể bán cả hai loại.
  const totalPurchase = new Map<string, number>();
  const addPurchase = (supplierId: string | null | undefined, amount: number) => {
    if (!supplierId) return;
    totalPurchase.set(supplierId, (totalPurchase.get(supplierId) ?? 0) + amount);
  };
  for (const lot of materialLotsRes.data ?? []) {
    addPurchase(lot.supplier_id, Number(lot.quantity_received) * Number(lot.unit_cost ?? 0));
  }
  for (const line of (receiptLinesRes.data ?? []) as any[]) {
    addPurchase(line.product_receipts?.supplier_id, Number(line.quantity) * Number(line.unit_cost ?? 0));
  }

  const payableBySupplier = new Map<string, number>();
  for (const d of debtsRes.data ?? []) {
    if (!d.supplier_id || d.status === "da_huy") continue;
    const outstanding = Number(d.total_amount ?? 0) - Number(d.paid_amount ?? 0);
    payableBySupplier.set(d.supplier_id, (payableBySupplier.get(d.supplier_id) ?? 0) + outstanding);
  }

  const pills = [
    { slug: "all", label: "Tất cả" },
    { slug: "active", label: "Đang hoạt động" },
    { slug: "inactive", label: "Ngừng hoạt động" },
  ];
  const counts: Record<string, number> = { all: suppliers.length, active: 0, inactive: 0 };
  for (const s of suppliers) {
    const status = s.status ?? "active";
    counts[status] = (counts[status] ?? 0) + 1;
  }

  const keyword = q.trim().toLowerCase();
  const rows = suppliers
    .filter((s) => statusFilter === "all" || (s.status ?? "active") === statusFilter)
    .filter((s) => !keyword || `${s.name} ${s.phone ?? ""} ${s.code ?? ""}`.toLowerCase().includes(keyword));

  const totalPayable = rows.reduce((sum, s) => sum + (payableBySupplier.get(s.id) ?? 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 max-md:-mx-3 max-md:-mt-3 max-md:border-b max-md:bg-card max-md:p-3 max-md:[&_form]:flex-1 max-md:[&_input]:h-11">
        <div className="flex items-center gap-3 max-md:contents">
          <h2 className="shrink-0 text-lg font-semibold whitespace-nowrap max-md:hidden">Nhà cung cấp</h2>
          <SearchBox
            action="/san-pham/nha-cung-cap"
            hidden={{ status: statusFilter === "all" ? "" : statusFilter }}
            defaultValue={q}
            placeholder="Tên / SĐT nhà cung cấp"
          />
        </div>
        <div className="flex items-center gap-2 max-md:contents">
          <button type="button" disabled className="rounded-lg border p-1.5 max-md:hidden text-muted-foreground/50">
            <Star className="h-4 w-4" />
          </button>
          <button type="button" disabled className="rounded-lg border p-1.5 text-muted-foreground/50 max-md:hidden">
            <Tag className="h-4 w-4" />
          </button>
          <ExportButton
            className="max-md:order-3 max-md:h-10 max-md:basis-full"
            filename="nha-cung-cap"
            headers={HEADERS}
            rows={rows.map((s) => [
              s.name,
              s.code ?? "",
              TYPE_LABEL[s.type ?? "san_pham"] ?? s.type,
              s.phone ?? "",
              s.address ?? "",
              (s.tags ?? []).join(", "),
              s.description ?? "",
              payableBySupplier.get(s.id) ?? 0,
              totalPurchase.get(s.id) ?? 0,
            ])}
          />
          <Button variant="outline" disabled className="max-md:hidden">
            Nhập
          </Button>
          <SupplierFormDialog />
        </div>
      </div>

      <div className="flex w-fit shrink-0 gap-1 rounded-lg bg-muted p-1 whitespace-nowrap">
        {pills.map((p) => (
          <Link
            key={p.slug}
            href={`/san-pham/nha-cung-cap?${new URLSearchParams({
              ...(p.slug === "all" ? {} : { status: p.slug }),
              ...(q ? { q } : {}),
            })}`}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              statusFilter === p.slug
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {p.label} <span className="text-xs text-muted-foreground">{counts[p.slug] ?? 0}</span>
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left">
              {HEADERS.map((h) => (
                <th key={h} className="whitespace-nowrap px-4 py-2.5 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={HEADERS.length} className="px-4 py-8 text-center text-muted-foreground">
                  {q ? "Không tìm thấy nhà cung cấp nào" : "Chưa có nhà cung cấp"}
                </td>
              </tr>
            )}
            {rows.map((s) => (
              <SupplierDetailDialog
                key={s.id}
                supplier={{
                  id: s.id,
                  code: s.code ?? "",
                  name: s.name,
                  phone: s.phone ?? "",
                  type: s.type ?? "san_pham",
                  status: s.status ?? "active",
                  description: s.description ?? "",
                  tags: s.tags ?? [],
                  image_url: s.image_url ?? "",
                  bank_name: s.bank_name ?? "",
                  bank_account_holder: s.bank_account_holder ?? "",
                  bank_account_number: s.bank_account_number ?? "",
                  address: s.address ?? "",
                }}
              >
                <tr className="cursor-pointer border-b last:border-0 hover:bg-muted/40">
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium text-primary">{s.name}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{s.code ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <Badge variant="outline" className="text-secondary">
                      {TYPE_LABEL[s.type ?? "san_pham"] ?? s.type}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{s.phone ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{s.address ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {(s.tags ?? []).length ? (s.tags as string[]).join(", ") : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{s.description ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{vnd(payableBySupplier.get(s.id) ?? 0)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{vnd(totalPurchase.get(s.id) ?? 0)}</td>
                </tr>
              </SupplierDetailDialog>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border bg-card px-4 py-2.5 text-sm text-muted-foreground">
        Tổng nợ: <span className="font-medium text-foreground">{vnd(totalPayable)}</span>
      </div>
    </div>
  );
}
