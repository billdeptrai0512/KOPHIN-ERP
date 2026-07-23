import Link from "next/link";
import { Star, Tag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/dashboard/DataTable";
import { cn } from "@/lib/utils";
import { vnd } from "@/lib/format";
import { SupplierFormDialog } from "./SupplierFormDialog";

const TYPE_LABEL: Record<string, string> = {
  san_pham: "Sản phẩm",
  npl: "Nguyên phụ liệu",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: statusFilter = "all" } = await searchParams;
  const supabase = await createClient();

  const [suppliersRes, lotsRes] = await Promise.all([
    supabase.from("suppliers").select("*").order("name"),
    supabase.from("material_lots").select("supplier_id, quantity_received, unit_cost"),
  ]);

  const suppliers = suppliersRes.data ?? [];
  const totalPurchaseBySupplier = new Map<string, number>();
  for (const lot of lotsRes.data ?? []) {
    if (!lot.supplier_id) continue;
    const amount = Number(lot.quantity_received) * Number(lot.unit_cost ?? 0);
    totalPurchaseBySupplier.set(lot.supplier_id, (totalPurchaseBySupplier.get(lot.supplier_id) ?? 0) + amount);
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

  const rows = statusFilter === "all" ? suppliers : suppliers.filter((s) => (s.status ?? "active") === statusFilter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Nhà cung cấp</h2>
        <div className="flex items-center gap-2">
          <button type="button" disabled className="rounded-lg border p-1.5 text-muted-foreground/50">
            <Star className="h-4 w-4" />
          </button>
          <button type="button" disabled className="rounded-lg border p-1.5 text-muted-foreground/50">
            <Tag className="h-4 w-4" />
          </button>
          <Button variant="outline" disabled>
            Xuất
          </Button>
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <SupplierFormDialog />
        </div>
      </div>

      <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
        {pills.map((p) => (
          <Link
            key={p.slug}
            href={p.slug === "all" ? "/san-pham/nha-cung-cap" : `/san-pham/nha-cung-cap?status=${p.slug}`}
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

      <DataTable
        headers={["Tên nhà cung cấp", "Mã nhà cung cấp", "Loại nhà cung cấp", "SĐT", "Địa chỉ", "Thẻ", "Mô tả", "Tổng mua"]}
        rows={rows.map((s) => [
          s.name,
          s.code ?? "—",
          <Badge key="type" variant="outline" className="text-secondary">
            {TYPE_LABEL[s.type ?? "san_pham"] ?? s.type}
          </Badge>,
          s.phone ?? "—",
          s.address ?? "—",
          (s.tags ?? []).length ? (s.tags as string[]).join(", ") : "—",
          s.description ?? "—",
          vnd(totalPurchaseBySupplier.get(s.id) ?? 0),
        ])}
        empty="Chưa có nhà cung cấp"
      />
    </div>
  );
}
