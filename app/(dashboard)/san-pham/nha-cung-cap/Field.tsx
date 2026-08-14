import { Label } from "@/components/ui/label";

// Nhãn nằm bên trái ô nhập (không phải trên như @/components/dashboard/Field)
// — đúng bố cục Pancake cho form nhà cung cấp. Dùng chung giữa
// SupplierFormDialog (tạo) và SupplierDetailDialog (sửa + công nợ).
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Label className="w-36 shrink-0 text-sm text-muted-foreground">{label}:</Label>
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function StackedField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
