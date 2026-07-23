"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TagInput } from "@/components/ui/tag-input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createSupplier } from "../actions";

const BANKS = [
  "Vietcombank",
  "Techcombank",
  "BIDV",
  "ACB",
  "MB Bank",
  "VPBank",
  "Agribank",
  "Sacombank",
  "TPBank",
  "VietinBank",
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Label className="w-36 shrink-0 text-sm text-muted-foreground">{label}:</Label>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function StackedField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

export function SupplierFormDialog() {
  const [status, setStatus] = useState("active");

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Tạo nhà cung cấp</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Tạo nhà cung cấp</DialogTitle>
        </DialogHeader>
        <form action={createSupplier} className="space-y-5">
          <div className="space-y-1.5">
            <Label className="text-sm text-muted-foreground">Trạng thái</Label>
            <Select name="status" defaultValue="active" onValueChange={setStatus}>
              <SelectTrigger className="w-full">
                <span
                  className={cn(
                    "mr-1 inline-block size-2 shrink-0 rounded-full",
                    status === "active" ? "bg-secondary" : "bg-muted-foreground"
                  )}
                />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Đang hoạt động</SelectItem>
                <SelectItem value="inactive">Ngừng hoạt động</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <Field label="Mã nhà cung cấp">
              <Input name="code" placeholder="Mã nhà cung cấp" />
            </Field>
            <Field label="Tên nhà cung cấp">
              <Input name="name" placeholder="Tên nhà cung cấp" required />
            </Field>
            <Field label="Số điện thoại">
              <Input name="phone" placeholder="SĐT" />
            </Field>
            <Field label="Loại nhà cung cấp">
              <Select name="type" defaultValue="san_pham">
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="san_pham">Sản phẩm</SelectItem>
                  <SelectItem value="npl">Nguyên phụ liệu</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <StackedField label="Mô tả">
              <Textarea name="description" placeholder="Mô tả nhà cung cấp" />
            </StackedField>
            <StackedField label="Hình ảnh:">
              <button
                type="button"
                disabled
                className="flex size-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground/50"
              >
                <Plus className="size-4" />
                Tải lên
              </button>
            </StackedField>
            <StackedField label="Thẻ">
              <TagInput name="tags" placeholder="Thêm thẻ..." />
            </StackedField>
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <h4 className="text-sm font-semibold">Thanh toán</h4>
            <Field label="Ngân hàng">
              <Select name="bank_name">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn ngân hàng" />
                </SelectTrigger>
                <SelectContent>
                  {BANKS.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Chủ tài khoản">
              <Input name="bank_account_holder" placeholder="Chủ tài khoản" />
            </Field>
            <Field label="Số tài khoản">
              <Input name="bank_account_number" placeholder="Số tài khoản" />
            </Field>
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <h4 className="text-sm font-semibold">Địa chỉ</h4>
            <Input name="address" placeholder="Địa chỉ" />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Hủy
              </Button>
            </DialogClose>
            <Button type="submit">Tạo</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
