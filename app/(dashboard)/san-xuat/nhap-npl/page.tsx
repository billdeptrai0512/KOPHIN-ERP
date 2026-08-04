import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { num, vnd, vndate, vntime } from "@/lib/format";
import { buildMaterialPicks } from "@/lib/material-picks";
import { ReceiptFormDialog } from "./ReceiptFormDialog";

const STATUS_LABEL: Record<string, string> = { draft: "Nháp", confirmed: "Đã xác nhận" };

const TABS = [
  { key: "phieu", label: "Theo phiếu nhập" },
  { key: "mau-ma", label: "Theo mẫu mã" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "phieu" } = await searchParams;
  const supabase = await createClient();
  const [materials, variants, suppliers, receipts, lines, lots] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("name"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("suppliers").select("id, name").eq("type", "npl").order("name"),
    supabase
      .from("material_receipts")
      .select("*, suppliers(name), material_receipt_lines(quantity, unit_cost)")
      .order("created_at", { ascending: false }),
    supabase
      .from("material_receipt_lines")
      .select(
        "id, lot_code, quantity, unit_cost, materials(code, name, unit), material_variants(code), material_receipts(code, status, created_at)"
      ),
    supabase.from("material_lots").select("lot_code, quantity_remaining"),
  ]);

  const pickItems = buildMaterialPicks(materials.data ?? [], variants.data ?? []);
  const receiptRows = receipts.data ?? [];

  const lineTotal = (r: any) =>
    (r.material_receipt_lines ?? []).reduce(
      (s: number, l: any) => s + Number(l.quantity) * Number(l.unit_cost ?? 0),
      0
    );
  const receiptQty = (r: any) =>
    (r.material_receipt_lines ?? []).reduce((s: number, l: any) => s + Number(l.quantity), 0);

  const totalQty = receiptRows.reduce((s: number, r: any) => s + receiptQty(r), 0);
  const totalMoney = receiptRows.reduce(
    (s: number, r: any) => s + lineTotal(r) + Number(r.shipping_fee ?? 0) - Number(r.discount ?? 0),
    0
  );

  // Tab "Theo mẫu mã": mỗi dòng phiếu nhập là 1 dòng. Phiếu nháp chưa sinh lô nên
  // "Còn trong kho" trống — lô chỉ được tạo lúc xác nhận (xem actions.ts).
  const remainingByLot = new Map((lots.data ?? []).map((l: any) => [l.lot_code, Number(l.quantity_remaining)]));
  const lineRows = (lines.data ?? [])
    .filter((l: any) => l.material_receipts)
    .sort((a: any, b: any) => (a.material_receipts.created_at < b.material_receipts.created_at ? 1 : -1));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex w-fit shrink-0 gap-1 rounded-lg bg-muted p-1 whitespace-nowrap">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/san-xuat/nhap-npl?tab=${t.key}`}
              className={cn(
                "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                tab === t.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto">
          <ReceiptFormDialog suppliers={suppliers.data ?? []} pickItems={pickItems} />
        </div>
      </div>

      {tab === "phieu" && (
        <DataTable
          headers={["Mã phiếu", "Nhà cung cấp", "Trạng thái", "Tổng số hàng", "Tổng tiền", "Ngày tạo"]}
          rows={receiptRows.map((r: any) => [
            <Link key="c" href="/san-xuat/nhap-npl" className="font-medium text-primary hover:underline">
              {r.code}
            </Link>,
            r.suppliers?.name ?? "—",
            <Badge key="s" variant="outline" className={r.status === "confirmed" ? "text-secondary" : "text-muted-foreground"}>
              {STATUS_LABEL[r.status] ?? r.status}
            </Badge>,
            num(receiptQty(r)),
            vnd(lineTotal(r) + Number(r.shipping_fee ?? 0) - Number(r.discount ?? 0)),
            vndate(r.created_at),
          ])}
          footer={["Tổng", "", "", num(totalQty), vnd(totalMoney), ""]}
          empty="Chưa có phiếu nhập NPL nào"
        />
      )}

      {tab === "mau-ma" && (
        <DataTable
          headers={[
            "Phiếu nhập",
            "Nguyên phụ liệu",
            "Thông tin chi tiết",
            "Kho",
            "Tổng số hàng",
            "Còn trong kho",
            "Giá nhập",
            "Tạo lúc",
            "Trạng thái",
          ]}
          rows={lineRows.map((l: any) => {
            const remaining = remainingByLot.get(l.lot_code);
            return [
              <span key="c" className="font-medium text-primary">
                {l.material_receipts.code}
              </span>,
              l.materials?.name ?? "—",
              l.material_variants?.code ?? "—",
              "Kho nguyên liệu",
              num(l.quantity),
              remaining == null ? "—" : num(remaining),
              vnd(l.unit_cost),
              vntime(l.material_receipts.created_at),
              <Badge
                key="s"
                variant="outline"
                className={l.material_receipts.status === "confirmed" ? "text-secondary" : "text-muted-foreground"}
              >
                {STATUS_LABEL[l.material_receipts.status] ?? l.material_receipts.status}
              </Badge>,
            ];
          })}
          footer={[
            "Tổng",
            "",
            "",
            "",
            num(lineRows.reduce((s: number, l: any) => s + Number(l.quantity), 0)),
            num(lineRows.reduce((s: number, l: any) => s + (remainingByLot.get(l.lot_code) ?? 0), 0)),
            "",
            "",
            "",
          ]}
          empty="Chưa có dòng nhập NPL nào"
        />
      )}

      {/* ponytail: "Tổng tiền còn lại" (công nợ NCC) bỏ qua — payments chưa nối
          vào phiếu nhập, xem ghi chú trong actions.ts. */}
      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm">
        <span>
          Tổng số hàng: <span className="font-medium text-secondary">{num(totalQty)}</span>
        </span>
        <span>
          Tổng tiền hàng: <span className="font-medium text-secondary">{vnd(totalMoney)}</span>
        </span>
      </div>
    </div>
  );
}
