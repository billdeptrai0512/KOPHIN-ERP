"use client";

import Form from "next/form";

// Form GET (next/form: điều hướng client, không tải lại trang) tự gửi khi đổi một ô — chọn ngày xong là tải luôn, không cần nút.
// `hidden` giữ các tham số lọc khác trên URL (giá trị rỗng thì bỏ), như SearchBox.
export function AutoSubmitForm({
  hidden = {},
  children,
  ...props
}: Omit<React.ComponentProps<typeof Form>, "hidden"> & { hidden?: Record<string, string> }) {
  return (
    <Form
      {...props}
      // Ô ngày ẩn icon lịch → bấm vào đâu cũng mở lịch (Chrome desktop không tự mở).
      onClick={(e) => {
        const t = e.target;
        if (t instanceof HTMLInputElement && t.type === "date") {
          try {
            t.showPicker();
          } catch {} // ponytail: trình duyệt cũ / iframe chặn showPicker thì bỏ qua
        }
      }}
      onChange={(e) => {
        const t = e.target;
        // Gõ tay ô ngày trên desktop: "2" ở ô năm đã thành 0002 — chờ gõ đủ năm.
        if (t instanceof HTMLInputElement && t.type === "date" && t.value && t.value < "1900") return;
        e.currentTarget.requestSubmit();
      }}
    >
      {Object.entries(hidden)
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
      {children}
    </Form>
  );
}
