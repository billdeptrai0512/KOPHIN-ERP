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
import { createSupplier } from "../actions";
import { Field, StackedField } from "./Field";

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

// Chỉ dùng để *tạo* nhà cung cấp. Sửa nhà cung cấp đã có nằm ở
// SupplierDetailDialog — modal hồ sơ đầy đủ (có cả công nợ) mở khi bấm vào
// dòng trong danh sách.
export function SupplierFormDialog() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("active");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Tạo nhà cung cấp</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Tạo nhà cung cấp</DialogTitle>
        </DialogHeader>
        <form
          action={async (fd) => {
            await createSupplier(fd);
            setOpen(false);
          }}
          className="space-y-5"
        >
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
            <StackedField label="Hình ảnh (URL)">
              <div className="flex items-center gap-2">
                <Thumb />
                <Input name="image_url" placeholder="https://..." />
              </div>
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
