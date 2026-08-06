import { cn } from "@/lib/utils";

const COLORS = ["bg-primary", "bg-secondary", "bg-accent", "bg-destructive"];

// Chữ tắt lấy 2 từ cuối ("Nguyễn Anh Bằng" → "AB") như Pancake — tên tiếng Việt
// để tên riêng ở cuối. Bỏ phần trong ngoặc trước đã, không thì "Anh Tuấn (khách
// lẻ)" ra "(L". Màu chốt theo tên để cùng một khách luôn ra cùng một màu giữa
// các lần mở.
export function avatarOf(name: string) {
  const words = name
    .replace(/\([^)]*\)?/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials = words.slice(-2).map((w) => w[0]).join("") || "?";
  const hash = [...name].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return { initials: initials.toUpperCase(), color: COLORS[hash % COLORS.length] };
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const { initials, color } = avatarOf(name);
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        color,
        className ?? "size-10 text-sm"
      )}
    >
      {initials}
    </span>
  );
}
