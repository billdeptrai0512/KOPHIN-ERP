"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, selectCls } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { createCustomer } from "./actions";

type Staff = { id: string; email: string | null };

// Chỉ dùng để *tạo* khách. Sửa khách đã có nằm ở CustomerDetailDialog — modal
// hồ sơ đầy đủ mở khi bấm vào dòng trong danh sách.
// compact: nút vuông chỉ có dấu +, đặt cạnh ô tìm trên điện thoại.
export function CustomerFormDialog({ staff, levels, compact }: { staff: Staff[]; levels: string[]; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const submitThen = makeSubmitThen(setOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {compact ? (
          <Button size="icon" aria-label="Tạo khách hàng" className="size-11 shrink-0 md:hidden">
            <Plus className="size-5" />
          </Button>
        ) : (
          <Button className="max-md:hidden">
            <Plus className="size-4" /> Tạo khách hàng
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tạo khách hàng</DialogTitle>
        </DialogHeader>

        <form className="space-y-3">
          <Field label="Tên khách hàng *">
            <Input name="name" required placeholder="Tên khách hàng" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Số điện thoại">
              <Input name="phone" placeholder="SĐT" />
            </Field>
            <Field label="Ngày sinh">
              <Input name="birthday" type="date" />
            </Field>
          </div>

          <Field label="Email">
            <Input name="email" type="email" placeholder="Địa chỉ email" />
          </Field>

          <Field label="Địa chỉ">
            <Input name="address" placeholder="Địa chỉ" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Loại khách hàng">
              <select name="customer_type" defaultValue="ban_le" className={selectCls}>
                <option value="ban_le">Bán lẻ</option>
                <option value="ban_si">Bán sỉ</option>
              </select>
            </Field>
            <Field label="Trạng thái">
              <select name="status" defaultValue="active" className={selectCls}>
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Ngừng hoạt động</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Cấp độ khách hàng">
              <Input name="level" list="customer-levels" placeholder="VD: Thân thiết" />
              <datalist id="customer-levels">
                {levels.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </Field>
            <Field label="Phân công cho">
              <select name="assigned_staff_id" defaultValue="" className={selectCls}>
                <option value="">— Chưa phân công —</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.email}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Mã giới thiệu">
            <Input name="referrer_code" placeholder="Mã của khách đã giới thiệu người này" />
          </Field>

          <div className="flex justify-end border-t pt-3">
            <Button type="submit" formAction={(fd) => submitThen(createCustomer, fd)}>
              Tạo khách hàng
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
