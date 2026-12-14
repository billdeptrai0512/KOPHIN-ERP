"use client";

// Form GET tự gửi khi đổi một ô — chọn ngày xong là tải luôn, không cần nút.
export function AutoSubmitForm(props: React.ComponentProps<"form">) {
  return <form {...props} onChange={(e) => e.currentTarget.requestSubmit()} />;
}
