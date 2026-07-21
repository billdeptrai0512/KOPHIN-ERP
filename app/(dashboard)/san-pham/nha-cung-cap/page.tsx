import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/dashboard/DataTable";
import { createSupplier } from "../actions";

export default async function Page() {
  const supabase = await createClient();
  const { data: suppliers } = await supabase.from("suppliers").select("*").order("name");

  return (
    <div className="space-y-4">
      <form
        action={createSupplier}
        className="grid grid-cols-2 items-end gap-2 rounded-xl border bg-card p-4 md:grid-cols-4"
      >
        <Input name="name" placeholder="Tên nhà cung cấp *" required />
        <Input name="phone" placeholder="Số điện thoại" />
        <Input name="address" placeholder="Địa chỉ" />
        <Button type="submit">Thêm NCC</Button>
      </form>
      <DataTable
        headers={["Tên", "SĐT", "Địa chỉ"]}
        rows={(suppliers ?? []).map((s) => [s.name, s.phone ?? "—", s.address ?? "—"])}
        empty="Chưa có nhà cung cấp"
      />
    </div>
  );
}
