"use client";

import { CreateButton } from "@/components/dashboard/CreateButton";
import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Field } from "@/components/dashboard/Field";
import { num, vnd } from "@/lib/format";
import { createProductionOrders } from "./actions";

type BomLine = { material_name: string; unit: string; qty_per_unit: number };
type ProductPick = { key: string; product_id: string; product_variant_id: string | null; name: string; code: string; variantCode: string; unit: string; processing_cost: number | null };
type Row = ProductPick & { planned_qty: string };
type Warehouse = { id: string; name: string };
type Staff = { id: string; email: string };

export function ProductionOrderFormDialog({
  productPicks,
  bomsByProduct,
  warehouses,
  workshops,
  staff,
}: {
  productPicks: ProductPick[];
  bomsByProduct: Record<string, BomLine[]>;
  warehouses: Warehouse[];
  workshops: Warehouse[];
  staff: Staff[];
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [tab, setTab] = useState<"san-pham" | "dinh-muc">("san-pham");

  function addRow(p: ProductPick) {
    if (rows.some((r) => r.key === p.key)) return;
    setRows((rs) => [...rs, { ...p, planned_qty: "" }]);
  }
  function updateRow(key: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const lines = rows.map((r) => ({
    product_id: r.product_id,
    product_variant_id: r.product_variant_id,
    name: r.name,
    planned_qty: r.planned_qty,
  }));

  const materialTotals = new Map<string, { unit: string; qty: number }>();
  for (const r of rows) {
    const qty = Number(r.planned_qty) || 0;
    if (qty <= 0) continue;
    for (const line of bomsByProduct[r.product_id] ?? []) {
      const cur = materialTotals.get(line.material_name) ?? { unit: line.unit, qty: 0 };
      cur.qty += line.qty_per_unit * qty;
      materialTotals.set(line.material_name, cur);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <CreateButton label="+ Tạo lệnh sản xuất" />
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Lệnh sản xuất</DialogTitle>
        </DialogHeader>

        <form action={async (fd) => { const r = await createProductionOrders(fd); if (r.error) toast("Không tạo được lệnh", r.error, "error"); }} className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
          <input type="hidden" name="lines" value={JSON.stringify(lines)} />

          <div className="space-y-4 overflow-y-auto border-r p-4">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <Field label="Kho chứa hàng:">
              <Select name="warehouse_id" defaultValue={warehouses[0]?.id}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn kho" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Kho NPL:">
              <Select name="material_warehouse_id" defaultValue={warehouses[0]?.id}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn kho NPL" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Phân công NV:">
              <Select name="assigned_staff_id">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn nhân viên" />
                </SelectTrigger>
                <SelectContent>
                  {staff.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Xưởng sản xuất:">
              <Select name="workshop_id">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn xưởng sản xuất" />
                </SelectTrigger>
                <SelectContent>
                  {workshops.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Thẻ:">
              <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground/50">
                Chọn thẻ
              </div>
            </Field>
            <Field label="Ghi chú sản xuất">
              <Textarea name="note" placeholder="Ghi chú" />
            </Field>
          </div>

          <div className="flex flex-col overflow-hidden">
            <div className="border-b p-3">
              <Select onValueChange={(key) => { const p = productPicks.find((x) => x.key === key); if (p) addRow(p); }}>
                <SelectTrigger className="w-full">
                  <Search className="size-4 text-muted-foreground/50" />
                  <SelectValue placeholder="Nhập mã, tên sản phẩm hoặc Barcode" />
                </SelectTrigger>
                <SelectContent>
                  {productPicks.map((p) => (
                    <SelectItem key={p.key} value={p.key}>
                      {p.name} - {p.variantCode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-4 border-b px-3">
              <button
                type="button"
                onClick={() => setTab("san-pham")}
                className={cn(
                  "border-b-2 px-1 py-2 text-sm font-medium transition-colors",
                  tab === "san-pham" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                Sản phẩm
              </button>
              <button
                type="button"
                onClick={() => setTab("dinh-muc")}
                className={cn(
                  "border-b-2 px-1 py-2 text-sm font-medium transition-colors",
                  tab === "dinh-muc" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                Định mức NPL
              </button>
            </div>

            <div className="flex-1 overflow-auto">
              {tab === "san-pham" ? (
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/50">
                    <tr className="border-b text-left">
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Tên sản phẩm</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã sản phẩm</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã mẫu / Thuộc tính</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Chi phí gia công/SP</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">SL sản xuất</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Hình ảnh</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-16 text-center text-muted-foreground">
                          Trống
                        </td>
                      </tr>
                    )}
                    {rows.map((r) => (
                      <tr key={r.key} className="border-b last:border-0">
                        <td className="whitespace-nowrap px-3 py-2">{r.name}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{r.code}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{r.variantCode}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                          {r.processing_cost ? vnd(r.processing_cost) : "—"}
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            className="h-8 w-24"
                            value={r.planned_qty}
                            onChange={(e) => updateRow(r.key, { planned_qty: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            disabled
                            className="flex size-8 items-center justify-center rounded-lg border border-dashed text-muted-foreground/50"
                          >
                            <Plus className="size-4" />
                          </button>
                        </td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/50">
                    <tr className="border-b text-left">
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Nguyên phụ liệu</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Tổng SL cần</th>
                    </tr>
                  </thead>
                  <tbody>
                    {materialTotals.size === 0 && (
                      <tr>
                        <td colSpan={2} className="px-4 py-16 text-center text-muted-foreground">
                          Trống
                        </td>
                      </tr>
                    )}
                    {[...materialTotals.entries()].map(([name, v]) => (
                      <tr key={name} className="border-b last:border-0">
                        <td className="whitespace-nowrap px-3 py-2">{name}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          {num(v.qty)} {v.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t p-3">
              <Button type="submit" disabled={rows.length === 0}>
                Tạo phiếu
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
