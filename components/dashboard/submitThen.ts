import type { ActionResult } from "@/lib/action-result";
import { toast } from "@/lib/toast";

// Server action chạy xong không tự đóng modal, mà React lại reset các input
// không kiểm soát trong khi state client (dòng đã thêm, v.v.) vẫn còn — bấm
// nhầm lần nữa là ra phiếu trùng. Đóng và dọn state ngay sau khi action trả
// về. Dùng chung cho mọi form dialog thay vì mỗi dialog tự định nghĩa lại.
// Action trả { error } (xem lib/action-result.ts) thì báo toast và GIỮ modal
// mở để người dùng sửa tiếp, không mất dữ liệu đã nhập.
export function makeSubmitThen(setOpen: (open: boolean) => void, ...resetFns: Array<() => void>) {
  return async function submitThen(action: (formData: FormData) => Promise<void | ActionResult>, formData: FormData) {
    const result = await action(formData);
    if (result?.error) {
      toast("Không lưu được", result.error, "error");
      return;
    }
    setOpen(false);
    for (const reset of resetFns) reset();
  };
}
