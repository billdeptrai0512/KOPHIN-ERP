import Link from "next/link";
import { RefreshCw, Tag, Filter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { vnd, vndate, num } from "@/lib/format";
import { buildProductPicks } from "@/lib/product-picks";
import { IssueFormDialog } from "./IssueFormDialog";

const STATUS_LABEL: Record<string, string> = { draft: "Mới", confirmed: "Hoàn thành", cancelled: "Đã huỷ" };
const STATUS_CLASS: Record<string, string> = { draft: "text-muted-foreground", confirmed: "text-secondary", cancelled: "text-destructive" };
const TABS = [
  { slug: "all", label: "Tất cả" },
  { slug: "draft", label: "Mới" },
  { slug: "confirmed", label: "Hoàn thành" },
  { slug: "cancelled", label: "Đã huỷ" },
] as const;
const UTILITY_ICONS = [RefreshCw, Tag, Filter];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: statusFilter = "all" } = await searchParams;
  const supabase = await createClient();

  const [products, suppliers, lots, issues] = await Promise.all([
    supabase.from("products").select("id, code, name, unit").order("name"),
    supabase.from("suppliers").select("id, name").eq("type", "san_pham").order("name"),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase
      .from("product_issues")
      .select("*, suppliers(name), product_issue_lines(quantity, unit_price)")
      .order("created_at", { ascending: false }),
  ]);

  const pickItems = buildProductPicks(products.data ?? [], lots.data ?? []);
  const all = issues.data ?? [];

  const counts: Record<string, number> = { all: all.length, draft: 0, confirmed: 0, cancelled: 0 };
  for (const i of all) counts[i.status] = (counts[i.status] ?? 0) + 1;
  const rows = statusFilter === "all" ? all : all.filter((i: any) => i.status === statusFilter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex w-fit gap-1 rounded-lg bg-muted p-1">
          <span className="rounded-md bg-card px-3 py-1.5 text-sm font-medium shadow-sm">Mặc định</span>
          <span className="px-3 py-1.5 text-sm text-muted-foreground/50">Xuất hàng ký gửi</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Xuất
          </Button>
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <IssueFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems} />
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">Xuất hàng</span>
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
            href={t.slug === "all" ? "/kho-hang/xuat-hang" : `/kho-hang/xuat-hang?status=${t.slug}`}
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
        headers={["ID", "Người tạo", "Kho", "Ghi chú", "Thẻ", "Nhà cung cấp", "Chiết khấu", "Tổng số hàng", "Tổng số tiền", "Thời gian tạo", "Trạng thái"]}
        rows={rows.map((i: any) => {
          const lines = i.product_issue_lines ?? [];
          const totalQty = lines.reduce((s: number, l: any) => s + Number(l.quantity), 0);
          const totalAmount = lines.reduce((s: number, l: any) => s + Number(l.quantity) * Number(l.unit_price ?? 0), 0);
          return [
            <span key="c" className="font-medium text-primary">
              {i.code}
            </span>,
            "—",
            "Kho thành phẩm",
            i.note || "—",
            "—",
            i.suppliers?.name ?? "—",
            vnd(i.discount ?? 0),
            num(totalQty),
            vnd(totalAmount - Number(i.discount ?? 0)),
            vndate(i.created_at),
            <Badge key="s" variant="outline" className={STATUS_CLASS[i.status] ?? "text-muted-foreground"}>
              {STATUS_LABEL[i.status] ?? i.status}
            </Badge>,
          ];
        })}
        empty="Chưa có phiếu xuất hàng nào"
      />
    </div>
  );
}
