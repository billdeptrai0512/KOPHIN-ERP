import Link from "next/link";
import { RefreshCw, Calendar, Tag, MapPin, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { vnd, vndate, num } from "@/lib/format";
import { buildProductPicks } from "@/lib/product-picks";
import { ReceiptFormDialog } from "./ReceiptFormDialog";

const STATUS_LABEL: Record<string, string> = { draft: "Mới", confirmed: "Đã xác nhận", cancelled: "Đã huỷ" };
const STATUS_CLASS: Record<string, string> = { draft: "text-muted-foreground", confirmed: "text-secondary", cancelled: "text-destructive" };
const KIND_LABEL: Record<string, string> = { phieu_chi: "Tạo phiếu chi", dieu_chinh: "Nhập điều chỉnh" };
const TABS = [
  { slug: "all", label: "Tất cả" },
  { slug: "draft", label: "Mới" },
  { slug: "confirmed", label: "Đã xác nhận" },
  { slug: "cancelled", label: "Đã huỷ" },
] as const;
const UTILITY_ICONS = [RefreshCw, Calendar, Tag, MapPin, Filter];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: statusFilter = "all" } = await searchParams;
  const supabase = await createClient();

  const [products, suppliers, receipts] = await Promise.all([
    supabase.from("products").select("id, code, name, unit").order("name"),
    supabase.from("suppliers").select("id, name").eq("type", "san_pham").order("name"),
    supabase
      .from("product_receipts")
      .select("*, suppliers(name), product_receipt_lines(quantity, unit_cost), product_lots(quantity_remaining)")
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildProductPicks(products.data ?? []);
  const all = receipts.data ?? [];

  const counts: Record<string, number> = { all: all.length, draft: 0, confirmed: 0, cancelled: 0 };
  for (const r of all) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const rows = statusFilter === "all" ? all : all.filter((r: any) => r.status === statusFilter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex w-fit gap-1 rounded-lg bg-muted p-1">
          <span className="rounded-md bg-card px-3 py-1.5 text-sm font-medium shadow-sm">Theo phiếu nhập</span>
          <span className="px-3 py-1.5 text-sm text-muted-foreground/50">Theo mẫu mã</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Tính giá vốn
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
          <ReceiptFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems} />
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">Theo phiếu nhập</span>
        <div className="flex gap-1 text-muted-foreground/50">
          {UTILITY_ICONS.map((Icon, i) => (
            <button key={i} type="button" disabled className="rounded p-1.5">
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.slug}
            href={t.slug === "all" ? "/kho-hang/nhap-hang" : `/kho-hang/nhap-hang?status=${t.slug}`}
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
        headers={["ID", "Người tạo", "Kho", "Ghi chú", "Nhà cung cấp", "Hành động", "Tổng số hàng", "Còn trong kho", "Tổng số tiền", "Phí vận chuyển", "Tạo lúc", "Trạng thái"]}
        rows={rows.map((r: any) => {
          const lines = r.product_receipt_lines ?? [];
          const totalQty = lines.reduce((s: number, l: any) => s + Number(l.quantity), 0);
          const totalAmount = lines.reduce((s: number, l: any) => s + Number(l.quantity) * Number(l.unit_cost ?? 0), 0);
          const remaining = (r.product_lots ?? []).reduce((s: number, l: any) => s + Number(l.quantity_remaining), 0);
          return [
            <span key="c" className="font-medium text-primary">
              {r.code}
            </span>,
            "—",
            "Kho thành phẩm",
            r.note || "—",
            r.suppliers?.name ?? "—",
            KIND_LABEL[r.kind] ?? r.kind,
            num(totalQty),
            num(remaining),
            vnd(totalAmount + Number(r.shipping_fee ?? 0) - Number(r.discount ?? 0)),
            vnd(r.shipping_fee ?? 0),
            vndate(r.created_at),
            <Badge key="s" variant="outline" className={STATUS_CLASS[r.status] ?? "text-muted-foreground"}>
              {STATUS_LABEL[r.status] ?? r.status}
            </Badge>,
          ];
        })}
        empty="Chưa có phiếu nhập hàng nào"
      />
    </div>
  );
}
