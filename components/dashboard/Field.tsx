import { Label } from "@/components/ui/label";

// Chưa có <Select> dùng chung nên các form vẫn xài <select> thường; giữ class
// ở một chỗ để mọi ô chọn cao bằng <Input>.
export const selectCls = "h-9 w-full rounded-md border bg-transparent px-3 text-sm";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

export function StaticField({ label, value }: { label: string; value: string }) {
  return (
    <Field label={label}>
      <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
        {value}
      </div>
    </Field>
  );
}
