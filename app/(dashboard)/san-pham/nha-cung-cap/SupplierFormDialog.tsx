"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TagInput } from "@/components/ui/tag-input";
import { Thumb } from "@/components/dashboard/Thumb";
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
import { createSupplier, updateSupplier } from "../actions";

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

export type SupplierEdit = {
  id: string;
  code: string;
  name: string;
  phone: string;
  type: string;
  status: string;
  description: string;
  tags: string[];
  image_url: string;
  bank_name: string;
  bank_account_holder: string;
  bank_account_number: string;
  address: string;
};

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

export function SupplierFormDialog({
  supplier,
  trigger,
}: {
  supplier?: SupplierEdit;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(supplier?.status ?? "active");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button>Tạo nhà cung cấp</Button>}</DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{supplier ? "Sửa nhà cung cấp" : "Tạo nhà cung cấp"}</DialogTitle>
        </DialogHeader>
        <form
          action={async (fd) => {
            await (supplier ? updateSupplier : createSupplier)(fd);
            setOpen(false);
          }}
          className="space-y-5"
        >
          {supplier && <input type="hidden" name="id" value={supplier.id} />}

          <div className="space-y-1.5">
            <Label className="text-sm text-muted-foreground">Trạng thái</Label>
            <Select name="status" defaultValue={status} onValueChange={setStatus}>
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
              <Input name="code" placeholder="Mã nhà cung cấp" defaultValue={supplier?.code} />
            </Field>
            <Field label="Tên nhà cung cấp">
              <Input name="name" placeholder="Tên nhà cung cấp" required defaultValue={supplier?.name} />
            </Field>
            <Field label="Số điện thoại">
              <Input name="phone" placeholder="SĐT" defaultValue={supplier?.phone} />
            </Field>
            <Field label="Loại nhà cung cấp">
              <Select name="type" defaultValue={supplier?.type ?? "san_pham"}>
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
              <Textarea name="description" placeholder="Mô tả nhà cung cấp" defaultValue={supplier?.description} />
            </StackedField>
            <StackedField label="Hình ảnh (URL)">
              <div className="flex items-center gap-2">
                <Thumb src={supplier?.image_url} alt={supplier?.name} />
                <Input name="image_url" placeholder="https://..." defaultValue={supplier?.image_url} />
              </div>
            </StackedField>
            <StackedField label="Thẻ">
              <TagInput name="tags" placeholder="Thêm thẻ..." defaultValue={supplier?.tags} />
            </StackedField>
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <h4 className="text-sm font-semibold">Thanh toán</h4>
            <Field label="Ngân hàng">
              <Select name="bank_name" defaultValue={supplier?.bank_name || undefined}>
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
              <Input
                name="bank_account_holder"
                placeholder="Chủ tài khoản"
                defaultValue={supplier?.bank_account_holder}
              />
            </Field>
            <Field label="Số tài khoản">
              <Input
                name="bank_account_number"
                placeholder="Số tài khoản"
                defaultValue={supplier?.bank_account_number}
              />
            </Field>
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <h4 className="text-sm font-semibold">Địa chỉ</h4>
            <Input name="address" placeholder="Địa chỉ" defaultValue={supplier?.address} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Hủy
              </Button>
            </DialogClose>
            <Button type="submit">{supplier ? "Lưu" : "Tạo"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
