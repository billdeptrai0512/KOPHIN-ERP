"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

// "2026-12-16" | "2026-12-16T09:30" -> "16/12/2026" | "16/12/2026 09:30"
export function vnFormat(value: string) {
  const [date, time] = value.split("T");
  const d = date.split("-").reverse().join("/");
  return time ? `${d} ${time.slice(0, 5)}` : d;
}

// Ô date gốc hiện theo locale trình duyệt và không đổi được bằng CSS → để trong
// suốt phủ lên trên, chữ dd/mm/yyyy nằm dưới. Bấm vào vẫn mở lịch gốc.
export function DateInput({
  className,
  value,
  defaultValue,
  onChange,
  onClick,
  ...props
}: React.ComponentProps<"input">) {
  const [inner, setInner] = useState(defaultValue);
  const v = String(value ?? inner ?? "");

  return (
    <span
      data-slot="input"
      className={cn(
        "relative flex items-center focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-disabled:opacity-50",
        className
      )}
    >
      <span className={cn("truncate", !v && "text-muted-foreground")}>
        {v ? vnFormat(v) : props.type === "datetime-local" ? "dd/mm/yyyy --:--" : "dd/mm/yyyy"}
      </span>
      <input
        {...props}
        value={value}
        defaultValue={defaultValue}
        onChange={(e) => {
          setInner(e.target.value);
          onChange?.(e);
        }}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.();
          } catch {} // ponytail: iframe / trình duyệt cũ chặn showPicker thì bỏ qua
          onClick?.(e);
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </span>
  );
}
