import type { ComponentProps } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Nút "Tạo ..." của thanh công cụ: desktop là nút chữ, mobile thu thành ô vuông 44px
// chỉ có dấu + (như nút Tạo đơn ở Đơn hàng). Dùng làm trigger của các dialog tạo phiếu.
export function CreateButton({ label, className, ...props }: { label: string } & ComponentProps<typeof Button>) {
  return (
    <Button aria-label={label} {...props} className={cn("max-md:order-2 max-md:size-11 max-md:shrink-0 max-md:px-0", className)}>
      <Plus className="size-5 md:hidden" />
      <span className="max-md:hidden">{label}</span>
    </Button>
  );
}
