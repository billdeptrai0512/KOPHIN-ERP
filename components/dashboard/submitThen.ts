// Server action chạy xong không tự đóng modal, mà React lại reset các input
// không kiểm soát trong khi state client (dòng đã thêm, v.v.) vẫn còn — bấm
// nhầm lần nữa là ra phiếu trùng. Đóng và dọn state ngay sau khi action trả
// về. Dùng chung cho mọi form dialog thay vì mỗi dialog tự định nghĩa lại.
export function makeSubmitThen(setOpen: (open: boolean) => void, ...resetFns: Array<() => void>) {
  return async function submitThen(action: (formData: FormData) => Promise<void>, formData: FormData) {
    await action(formData);
    setOpen(false);
    for (const reset of resetFns) reset();
  };
}
