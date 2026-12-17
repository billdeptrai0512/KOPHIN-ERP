"use client";

import type { ComponentProps } from "react";
import type { ActionResult } from "@/lib/action-result";
import { toast } from "@/lib/toast";

// <form> cho Server Component: action trả { error } thì báo toast thay vì để
// lỗi nổi lên trang lỗi. Action phải bọc bằng guard() (lib/action-result.ts).
export function ActionForm({
  action,
  errorTitle = "Không lưu được",
  ...props
}: Omit<ComponentProps<"form">, "action"> & {
  action: (formData: FormData) => Promise<ActionResult>;
  errorTitle?: string;
}) {
  return (
    <form
      {...props}
      action={async (fd) => {
        const r = await action(fd);
        if (r.error) toast(errorTitle, r.error, "error");
      }}
    />
  );
}
