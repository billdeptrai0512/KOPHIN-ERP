"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, selectCls } from "@/components/dashboard/Field";
import { useServerAction } from "@/components/dashboard/useServerAction";
import { backOr } from "@/lib/back";
import { createCustomer } from "./actions";

type Staff = { id: string; email: string | null };

// Trang tạo khách (/khach-hang/moi). Sửa khách đã có nằm ở CustomerProfile.
export function CustomerForm({ staff, levels }: { staff: Staff[]; levels: string[] }) {
  const router = useRouter();
  const { pending, error, run } = useServerAction();

  return (
    <form className="mx-auto max-w-2xl space-y-3 rounded-xl border bg-card p-4">
      <Field label="Tên khách hàng *">
        <Input name="name" required placeholder="Tên khách hàng" />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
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

      <div className="grid gap-3 sm:grid-cols-2">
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

      <div className="grid gap-3 sm:grid-cols-2">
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

      <div className="flex items-center justify-end gap-3 border-t pt-3">
        {error && <span className="mr-auto text-sm text-destructive">{error}</span>}
        <Button
          type="submit"
          disabled={pending}
          formAction={(fd) =>
            run(async () => {
              await createCustomer(fd);
              backOr(router, "/khach-hang");
            })
          }
        >
          Tạo khách hàng
        </Button>
      </div>
    </form>
  );
}
