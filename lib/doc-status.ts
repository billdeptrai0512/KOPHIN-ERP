// Vòng đời chung của phiếu kho (nhập, xuất, kiểm — thành phẩm lẫn NPL).
// Cố ý KHÔNG phải file "use server": setDocStatus nhận tên bảng, không được
// trở thành action gọi thẳng từ client.
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { Batch } from "@/lib/batch";
import type { StatusOption } from "@/components/dashboard/StatusSelect";
import type { reverseProductWarehouseDoc } from "@/lib/warehouse-cancel";

// Chỉ hiện những trạng thái đi tới được: trạng thái chốt phải chốt từ modal
// (mới sinh/trừ lô), phiếu đã chốt chỉ còn đường huỷ, phiếu đã huỷ thì hết đường.
export const statusOptionsFor = (options: StatusOption[], status: string, final = "confirmed") =>
  status === "cancelled"
    ? options.filter((o) => o.slug === "cancelled")
    : status === final
      ? options.filter((o) => o.slug === final || o.slug === "cancelled")
      : options.filter((o) => o.slug !== final);

export async function setDocStatus({
  table,
  id,
  status,
  finalStatus = "confirmed",
  freeStatuses,
  notFound,
  cancelNote,
  reverse,
  extra = {},
  paths,
}: {
  table: string;
  id: string;
  status: string;
  finalStatus?: string;
  freeStatuses: string[];
  notFound: string;
  cancelNote: string;
  reverse: typeof reverseProductWarehouseDoc;
  extra?: Record<string, string | null>;
  paths: string[];
}) {
  // Tên bảng truyền động nên không dùng kiểu sinh ra (bảng nào cũng có code/status).
  const supabase: SupabaseClient = await createClient();
  const { data: doc } = await supabase.from(table).select("code, status").eq("id", id).single();
  if (!doc) throw new Error(notFound);
  if (doc.status === status) return;
  if (doc.status === "cancelled") throw new Error("Phiếu đã huỷ");

  // Đảo kho và đổi trạng thái chạy chung một giao dịch.
  const batch = new Batch();

  if (status === "cancelled") {
    if (doc.status === finalStatus) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      await reverse(supabase, batch, table, id, `${cancelNote} ${doc.code}`, user?.email ?? null);
    }
  } else if (doc.status === finalStatus || !freeStatuses.includes(status)) {
    throw new Error("Trạng thái không hợp lệ");
  }

  batch.update(table, { status, ...extra }, "id", id);
  await batch.commit(supabase);

  for (const p of paths) revalidatePath(p);
}
