"use client";

import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/dashboard/Field";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { num, vndatetime } from "@/lib/format";
import { updateMaterialVariant } from "./actions";

export type VariantDetail = {
  id: string; // rỗng = NPL chưa có bản ghi mẫu mã, lưu lần đầu sẽ tạo
  materialId: string;
  code: string;
  sale_price: string;
  cost_price: string;
  materialCode: string;
  materialName: string;
  attributes: { name: string; value: string }[];
  received: number;
  remaining: number;
  history: { action: string; change: number; balance: number; at: string }[];
};

export function VariantDetailDialog({
  variant,
  trigger,
}: {
  variant: VariantDetail;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto bg-muted sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Chi tiết mẫu mã NPL</DialogTitle>
        </DialogHeader>

        <form
          id={`variant-form-${variant.id || variant.materialId}`}
          action={async (fd) => {
            await updateMaterialVariant(fd);
            setOpen(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="id" value={variant.id} />
          <input type="hidden" name="material_id" value={variant.materialId} />

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-4 rounded-xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <ImageIcon className="size-4" />
                </div>
                <div>
                  <p className="font-medium">{variant.materialName}</p>
                  <p className="text-sm text-muted-foreground">Mã NPL: {variant.materialCode}</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Mã mẫu NPL">
                  <Input name="code" defaultValue={variant.code} required />
                </Field>
                <Field label="Thuộc tính mẫu mã NPL">
                  <Input
                    disabled
                    value={variant.attributes.map((a) => `${a.name}: ${a.value}`).join(", ")}
                    placeholder="Không có thuộc tính"
                  />
                </Field>
                <Field label="Giá bán">
                  <MoneyInput name="sale_price" defaultValue={Number(variant.sale_price) || 0} />
                </Field>
                <Field label="Giá nhập cuối">
                  <MoneyInput name="cost_price" defaultValue={Number(variant.cost_price) || 0} />
                </Field>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border bg-card p-4">
              <h4 className="text-sm font-semibold">Tồn kho</h4>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-left whitespace-nowrap">
                    <th className="px-3 py-2 font-medium">Chi tiết</th>
                    <th className="px-3 py-2 text-right font-medium">Tồn kho</th>
                    <th className="px-3 py-2 text-right font-medium">Tổng số lượng</th>
                  </tr>
                </thead>
                <tbody>
                  {/* ponytail: hệ thống mới có 1 kho NPL (xem README) — thêm dòng
                      theo kho khi nào có bảng warehouses thật. */}
                  <tr>
                    <td className="px-3 py-2">Kho nguyên liệu</td>
                    <td className="px-3 py-2 text-right">{num(variant.remaining)}</td>
                    <td className="px-3 py-2 text-right">{num(variant.received)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
            <h4 className="text-sm font-semibold">Lịch sử điều chỉnh</h4>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left whitespace-nowrap">
                  <th className="px-3 py-2 font-medium">Hành động</th>
                  <th className="px-3 py-2 font-medium">Kho</th>
                  <th className="px-3 py-2 text-right font-medium">Thay đổi</th>
                  <th className="px-3 py-2 text-right font-medium">Tồn kho</th>
                  <th className="px-3 py-2 font-medium">Ngày cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {variant.history.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                      Chưa có biến động
                    </td>
                  </tr>
                )}
                {variant.history.map((h, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="px-3 py-2 text-primary">{h.action}</td>
                    <td className="px-3 py-2">Kho nguyên liệu</td>
                    <td className="px-3 py-2 text-right">
                      {h.change > 0 ? "+" : ""}
                      {num(h.change)}
                    </td>
                    <td className="px-3 py-2 text-right">{num(h.balance)}</td>
                    <td className="px-3 py-2">{vndatetime(new Date(h.at))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <Button type="submit">Lưu</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
