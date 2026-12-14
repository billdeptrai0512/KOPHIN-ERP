import { ArrowRight } from "lucide-react";
import { AutoSubmitForm } from "@/components/dashboard/AutoSubmitForm";
import { TopbarSlot } from "@/components/layout/TopbarSlot";

// "Từ ngày → Đến ngày" trên header mobile: form GET tự gửi, `hidden` giữ param khác.
// Ô date hiện theo locale trình duyệt (EN ra mm/dd/yyyy) → ẩn hẳn chữ gốc (kể cả
// khi focus) và phủ nhãn dd/mm/yyyy; chạm ô là mở lịch (showPicker ở AutoSubmitForm),
// không gõ tay.
const BOX =
  "h-10 w-full rounded-lg bg-card text-transparent shadow-sm [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-datetime-edit]:opacity-0 [&::-webkit-date-and-time-value]:opacity-0";

export function HeaderDateRange({
  action,
  hidden,
  from,
  to,
  children,
}: {
  action: string;
  hidden?: Record<string, string>;
  from?: string;
  to?: string;
  /** Nút thêm sau ô ngày (vd. lọc), nằm trước chuông. */
  children?: React.ReactNode;
}) {
  return (
    <TopbarSlot>
      {/* key theo ngày: đổi kỳ bằng nút (điều hướng client) thì ô nạp lại giá trị mới. */}
      <AutoSubmitForm key={`${from}|${to}`} action={action} hidden={hidden} className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
        <DateBox name="from" label="Từ ngày" value={from} />
        <ArrowRight className="size-4 shrink-0 text-foreground/60" />
        <DateBox name="to" label="Đến ngày" value={to} />
      </AutoSubmitForm>
      {children}
    </TopbarSlot>
  );
}

// ponytail: nhãn lấy từ props (URL), giữa lúc chọn ngày và trang tải lại nhãn còn giá trị cũ
// một nhịp; cần tức thì thì chuyển sang client component giữ state.
function DateBox({ name, label, value }: { name: string; label: string; value?: string }) {
  const [y, m, d] = value?.split("-") ?? [];
  return (
    <label className="relative min-w-0 flex-1">
      <input type="date" name={name} aria-label={label} defaultValue={value} className={BOX} />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {value ? `${d}/${m}/${y}` : <span className="text-muted-foreground">dd/mm/yyyy</span>}
      </span>
    </label>
  );
}
