import type { createClient } from "./server";

type Client = Awaited<ReturnType<typeof createClient>>;

// v_staff là view nên mọi cột sinh ra đều nullable; id/email của nhân viên thật
// luôn có, lọc ở đây một lần thay vì ép kiểu ở từng trang.
export async function getStaff(supabase: Client) {
  const { data } = await supabase.from("v_staff").select("id, email").order("email");
  return (data ?? []).flatMap((s) => (s.id ? [{ id: s.id, email: s.email ?? "" }] : []));
}
