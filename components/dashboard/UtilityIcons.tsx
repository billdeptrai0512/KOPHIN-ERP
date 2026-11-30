import type { LucideIcon } from "lucide-react";

// Các nút tiện ích chưa làm của Pancake — để mờ cho đúng bố cục.
export function UtilityIcons({ icons }: { icons: LucideIcon[] }) {
  return (
    <div className="flex gap-1 text-muted-foreground/50">
      {icons.map((Icon, i) => (
        <button key={i} type="button" disabled className="rounded p-1.5">
          <Icon className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}
