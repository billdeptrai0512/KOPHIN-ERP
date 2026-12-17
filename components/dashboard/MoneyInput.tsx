"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Minus, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { num } from "@/lib/format";

const MONEY_CHARS = /[^\d,]/g;
const DECIMAL_CHARS = /[^\d.]/g;

// Ô tiền theo quy ước VN: "." là phân cách nghìn (bỏ đi), "," là phần thập phân
// — cần cho đơn giá lẻ như 1kg = 125.500đ => 1g = 125,5đ (DB numeric(12,2)).
function parseMoney(input: string): string {
  const [whole, ...rest] = input.replace(MONEY_CHARS, "").split(",");
  return rest.length ? `${whole}.${rest.join("")}` : whole;
}

// Shared layout for "number field with a suffix and left-side spinner buttons" —
// used for money (đ, dot-grouped) and product quantity (unit, decimal) fields.
export function SpinnerInput({
  value,
  onChange,
  suffix,
  label,
  className,
  invalid,
  step = 1,
  min = 0,
  formatThousands,
  mobileStepper,
}: {
  mobileStepper?: boolean; // mobile: nút − | + gộp một cụm, luôn hiện bên trái trong ô
  value: number;
  onChange: (v: number) => void;
  suffix: string;
  label?: string;
  className?: string;
  invalid?: boolean;
  step?: number;
  min?: number;
  formatThousands?: boolean;
}) {
  // Reformatting on every keystroke fights the caret, so while editing we track the
  // raw text the user typed and only show the formatted form once blurred.
  const [text, setText] = useState<string | null>(null);

  return (
    <div className={cn("group relative", className)}>
      {label ? (
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
          {label}
        </span>
      ) : (
        <div className={cn("pointer-events-none absolute left-1 top-1/2 flex -translate-y-1/2 flex-col opacity-0 transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100", mobileStepper && "max-md:hidden")}>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onChange(value + step)}
            className="flex h-3.5 w-4 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onChange(Math.max(min, value - step))}
            className="flex h-3.5 w-4 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      )}
      {mobileStepper && (
        <div className="absolute inset-y-px left-px flex w-9 flex-col divide-y overflow-hidden rounded-l-[9px] border-r border-input bg-background md:hidden">
          <button
            type="button"
            aria-label="Tăng số lượng"
            onClick={() => onChange(value + step)}
            className="flex flex-1 items-center justify-center"
          >
            <Plus className="size-3" />
          </button>
          <button
            type="button"
            aria-label="Giảm số lượng"
            disabled={value <= 0}
            onClick={() => onChange(Math.max(0, value - step))}
            className="flex flex-1 items-center justify-center disabled:opacity-30"
          >
            <Minus className="size-3" />
          </button>
        </div>
      )}
      <Input
        type="text"
        inputMode={formatThousands ? "numeric" : "decimal"}
        value={text ?? (formatThousands ? num(value) : String(value))}
        onFocus={() =>
          setText(value === 0 ? "" : formatThousands ? String(value).replace(".", ",") : String(value))
        }
        onBlur={() => setText(null)}
        onChange={(e) => {
          const typed = e.target.value;
          const raw = formatThousands ? parseMoney(typed) : typed.replace(",", ".").replace(DECIMAL_CHARS, "");
          setText(formatThousands ? raw.replace(".", ",") : raw);
          const n = Number(raw);
          onChange(Number.isFinite(n) ? n : 0);
        }}
        className={cn(
          "text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          label ? "pl-10" : mobileStepper ? "pl-7 max-md:pl-12" : "pl-7",
          suffix.length > 1 ? "pr-12" : "pr-6",
          invalid && "border-destructive"
        )}
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        {suffix}
      </span>
    </div>
  );
}

// Ô nhập tiền dùng chung toàn app. Có 2 cách dùng:
//   - controlled: <MoneyInput value={x} onChange={setX} />
//   - trong form server action: <MoneyInput name="shipping_fee" defaultValue={0} />
//     (tự giữ state, kèm input hidden mang số thô để FormData đọc được)
export function MoneyInput({
  value,
  onChange,
  name,
  defaultValue = 0,
  label,
  className,
}: {
  value?: number;
  onChange?: (v: number) => void;
  name?: string;
  defaultValue?: number;
  label?: string;
  className?: string;
}) {
  const [self, setSelf] = useState(defaultValue);
  const current = value ?? self;

  return (
    <>
      <SpinnerInput
        value={current}
        onChange={onChange ?? setSelf}
        suffix="đ"
        label={label}
        className={className}
        formatThousands
      />
      {name && <input type="hidden" name={name} value={current} />}
    </>
  );
}
