"use client";

import { CreateButton } from "@/components/dashboard/CreateButton";
import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { createBom } from "./actions";

type ProductPick = { key: string; product_id: string; label: string; variantCode: string };
type MaterialPick = { key: string; material_id: string; label: string; unit: string };
type ProductRow = { key: string; product_id: string; name: string; variantCode: string; processing_cost: string; depreciation_cost: string; outside_service_cost: string };
type MaterialRow = { key: string; material_id: string; name: string; unit: string; qty_per_unit: string };

export function BomFormDialog({
  productPicks,
  materialPicks,
}: {
  productPicks: { variant: ProductPick[]; base: ProductPick[] };
  materialPicks: MaterialPick[];
}) {
  const [mode, setMode] = useState<"variant" | "base">("variant");
  const [productRows, setProductRows] = useState<ProductRow[]>([]);
  const [materialRows, setMaterialRows] = useState<MaterialRow[]>([]);

  function addProduct(p: ProductPick) {
    if (productRows.some((r) => r.product_id === p.product_id)) return; // mẫu mã cùng sản phẩm dùng chung định mức
    setProductRows((rows) => [
      ...rows,
      { key: p.key, product_id: p.product_id, name: p.label, variantCode: p.variantCode, processing_cost: "", depreciation_cost: "", outside_service_cost: "" },
    ]);
  }
  function updateProduct(key: string, patch: Partial<ProductRow>) {
    setProductRows((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addMaterial(m: MaterialPick) {
    if (materialRows.some((r) => r.material_id === m.material_id)) return;
    setMaterialRows((rows) => [...rows, { key: m.key, material_id: m.material_id, name: m.label, unit: m.unit, qty_per_unit: "" }]);
  }
  function updateMaterial(key: string, patch: Partial<MaterialRow>) {
    setMaterialRows((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const products = productRows.map((r) => ({
    product_id: r.product_id,
    processing_cost: r.processing_cost,
    depreciation_cost: r.depreciation_cost,
    outside_service_cost: r.outside_service_cost,
  }));
  const materialLines = materialRows.map((r) => ({ material_id: r.material_id, qty_per_unit: r.qty_per_unit }));

  return (
    <Dialog>
      <DialogTrigger asChild>
        <CreateButton label="+ Tạo định mức NPL" />
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto bg-muted sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Thêm định mức nguyên phụ liệu - BOM</DialogTitle>
        </DialogHeader>

        <form action={async (fd) => { const r = await createBom(fd); if (r.error) toast("Không lưu được", r.error, "error"); }} className="space-y-4">
          <input type="hidden" name="products" value={JSON.stringify(products)} />
          <input type="hidden" name="material_lines" value={JSON.stringify(materialLines)} />

          <div className="flex items-center gap-2">
            <div className="flex shrink-0 gap-1 rounded-lg bg-muted p-1 text-sm">
              <button
                type="button"
                onClick={() => setMode("variant")}
                className={cn("whitespace-nowrap rounded-md px-3 py-1.5 font-medium", mode === "variant" ? "bg-card shadow-sm" : "text-muted-foreground")}
              >
                Mẫu mã
              </button>
              <button
                type="button"
                onClick={() => setMode("base")}
                className={cn("whitespace-nowrap rounded-md px-3 py-1.5 font-medium", mode === "base" ? "bg-card shadow-sm" : "text-muted-foreground")}
              >
                Sản phẩm
              </button>
            </div>
            <Select value="" onValueChange={(key) => { const p = productPicks[mode].find((x) => x.key === key); if (p) addProduct(p); }}>
              <SelectTrigger className="w-full">
                <Search className="size-4 text-muted-foreground/50" />
                <SelectValue placeholder="Nhập mã, tên sản phẩm hoặc Barcode" />
              </SelectTrigger>
              <SelectContent>
                {productPicks[mode].map((p) => (
                  <SelectItem key={p.key} value={p.key}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 rounded-xl border bg-card">
            <h4 className="px-4 pt-3 text-sm font-semibold">Danh sách sản phẩm</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-left whitespace-nowrap">
                    <th className="px-4 py-2 font-medium">Tên sản phẩm</th>
                    <th className="px-4 py-2 font-medium">Mã mẫu mã</th>
                    <th className="px-4 py-2 font-medium">Chi phí gia công/SP</th>
                    <th className="px-4 py-2 font-medium">Khấu hao tài sản</th>
                    <th className="px-4 py-2 font-medium">Chi phí dịch vụ ngoài</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {productRows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                        Trống
                      </td>
                    </tr>
                  )}
                  {productRows.map((r) => (
                    <tr key={r.key} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-4 py-2">{r.name}</td>
                      <td className="whitespace-nowrap px-4 py-2 font-medium text-primary">{r.variantCode || "—"}</td>
                      <td className="px-4 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(r.processing_cost) || 0}
                          onChange={(n) => updateProduct(r.key, { processing_cost: String(n) })}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(r.depreciation_cost) || 0}
                          onChange={(n) => updateProduct(r.key, { depreciation_cost: String(n) })}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(r.outside_service_cost) || 0}
                          onChange={(n) => updateProduct(r.key, { outside_service_cost: String(n) })}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() => setProductRows((rows) => rows.filter((x) => x.key !== r.key))}
                          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border bg-card">
            <div className="flex items-center justify-between px-4 pt-3">
              <h4 className="text-sm font-semibold">Nguyên phụ liệu</h4>
              <Select value="" onValueChange={(key) => { const m = materialPicks.find((x) => x.key === key); if (m) addMaterial(m); }}>
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="Thêm nguyên phụ liệu" />
                </SelectTrigger>
                <SelectContent>
                  {materialPicks.map((m) => (
                    <SelectItem key={m.key} value={m.key}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-left whitespace-nowrap">
                    <th className="px-4 py-2 font-medium">Nguyên phụ liệu</th>
                    <th className="px-4 py-2 font-medium">SL / 1 đơn vị SP</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {materialRows.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                        Trống
                      </td>
                    </tr>
                  )}
                  {materialRows.map((r) => (
                    <tr key={r.key} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-4 py-2">
                        {r.name} <span className="text-muted-foreground">({r.unit})</span>
                      </td>
                      <td className="px-4 py-2">
                        <Input
                          type="number"
                          step="0.0001"
                          className="h-8 w-28"
                          value={r.qty_per_unit}
                          onChange={(e) => updateMaterial(r.key, { qty_per_unit: e.target.value })}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() => setMaterialRows((rows) => rows.filter((x) => x.key !== r.key))}
                          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked disabled />
              Đồng bộ định mức cho tất cả mẫu mã
            </label>
            <Button
              type="submit"
              disabled={!productRows.length || !materialRows.length || materialRows.some((r) => !(Number(r.qty_per_unit) > 0))}
            >
              <Plus className="size-3.5" /> Tạo
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
