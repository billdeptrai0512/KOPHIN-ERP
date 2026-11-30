"use client";

import { useState } from "react";
import { Field as StackedField } from "@/components/dashboard/Field";
import { TagInput } from "@/components/ui/tag-input";
import { Thumb } from "@/components/dashboard/Thumb";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Field } from "./Field";
import type { SupplierEdit } from "./SupplierDetailDialog";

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

// Các ô nhập hồ sơ nhà cung cấp, dùng cho cả modal tạo lẫn modal sửa.
export function SupplierFields({ supplier, cardClass }: { supplier?: SupplierEdit; cardClass?: string }) {
  const [status, setStatus] = useState(supplier?.status || "active");

  return (
    <>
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

      <div className={cn("space-y-3 rounded-xl border p-4", cardClass)}>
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
          <Select name="type" defaultValue={supplier?.type || "san_pham"}>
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

      <div className={cn("space-y-3 rounded-xl border p-4", cardClass)}>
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
          <Input name="bank_account_holder" placeholder="Chủ tài khoản" defaultValue={supplier?.bank_account_holder} />
        </Field>
        <Field label="Số tài khoản">
          <Input name="bank_account_number" placeholder="Số tài khoản" defaultValue={supplier?.bank_account_number} />
        </Field>
      </div>

      <div className={cn("space-y-3 rounded-xl border p-4", cardClass)}>
        <h4 className="text-sm font-semibold">Địa chỉ</h4>
        <Input name="address" placeholder="Địa chỉ" defaultValue={supplier?.address} />
      </div>
    </>
  );
}
