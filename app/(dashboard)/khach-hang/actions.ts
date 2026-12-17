"use server";

import type { Database } from "@/lib/supabase/db";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { normPhone } from "@/lib/format";
import { parseJsonArray } from "@/lib/utils";
import { buildCustomerPicks, type CustomerAddress } from "@/lib/customer-picks";
import { orderProductSummary } from "@/lib/order-lines";

// Dialog "Tạo khách hàng" và modal hồ sơ không có cùng bộ ô: modal có CCCD /
// giới tính / thẻ / nguồn khách, dialog tạo thì không. Chỉ ghi những cột form
// thực sự gửi lên — nếu ghi cả bộ thì lưu từ form ngắn sẽ xoá trắng các cột
// chỉ có trong form kia.
function customerValues(formData: FormData) {
  const values: Record<string, unknown> = {};
  const trimmed = (key: string) => String(formData.get(key) ?? "").trim() || null;
  const set = (key: string, value: unknown) => {
    if (formData.has(key)) values[key] = value;
  };

  set("name", String(formData.get("name") ?? "").trim());
  for (const key of [
    "phone",
    "email",
    "address",
    "cccd",
    "level",
    "gender",
    "invoice_company_name",
    "invoice_tax_code",
    "invoice_address",
  ]) {
    const v = trimmed(key);
    set(key, key === "phone" && v ? normPhone(v) : v);
  }
  set("customer_type", String(formData.get("customer_type") || "ban_le"));
  set("status", String(formData.get("status") || "active"));
  set("assigned_staff_id", String(formData.get("assigned_staff_id") ?? "") || null);
  set("birthday", String(formData.get("birthday") ?? "") || null);
  for (const key of ["tags", "sources"]) {
    set(key, parseJsonArray(formData.get(key)));
  }
  // Switch tắt thì trình duyệt không gửi field nào cả, nên "tắt" và "form này
  // không có ô đó" trông giống hệt nhau. Ô hidden đi kèm để phân biệt.
  if (formData.has("has_level_discount")) {
    values.level_discount = formData.get("level_discount") === "on";
  }
  // Chỉ những trường có trong form mới có mặt; sửa thì không cần đủ cột bắt buộc.
  return values as Database["public"]["Tables"]["customers"]["Insert"];
}

// Ô "Mã giới thiệu" nhập mã của *người giới thiệu*, không phải mã của khách
// đang sửa — đổi mã thành id ở đây, mã sai thì báo lỗi chứ không lặng lẽ bỏ.
async function resolveReferrer(
  supabase: Awaited<ReturnType<typeof createClient>>,
  formData: FormData,
  selfId?: string
) {
  if (!formData.has("referrer_code")) return {};
  const code = String(formData.get("referrer_code") ?? "").trim();
  if (!code) return { referred_by: null };

  const { data } = await supabase.from("customers").select("id").eq("referral_code", code).maybeSingle();
  if (!data) throw new Error(`Không tìm thấy khách hàng có mã giới thiệu "${code}"`);
  if (data.id === selfId) throw new Error("Khách hàng không thể tự giới thiệu chính mình");
  return { referred_by: data.id };
}

export async function createCustomer(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("customers").insert({
    ...customerValues(formData),
    ...(await resolveReferrer(supabase, formData)),
    created_by: user?.email ?? null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/khach-hang");
}

export async function updateCustomer(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));

  const { error } = await supabase
    .from("customers")
    .update({ ...customerValues(formData), ...(await resolveReferrer(supabase, formData, id)) })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/khach-hang");
}

// Sửa nhanh SĐT/email ngay trên form tạo đơn (rời ô là lưu).
export async function updateCustomerContact(id: string, field: "phone" | "email", value: string) {
  if (field !== "phone" && field !== "email") throw new Error("Trường không hợp lệ");
  const trimmed = field === "phone" ? normPhone(value.trim()) : value.trim();
  if (!trimmed) return;

  const supabase = await createClient();
  // .single(): RLS chặn thì update 0 dòng mà không báo lỗi — bắt ở đây.
  const { error } = await supabase.from("customers").update(field === "phone" ? { phone: trimmed } : { email: trimmed }).eq("id", id).select("id").single();
  if (error) throw new Error(error.message);
  revalidatePath("/khach-hang");
  revalidatePath("/ban-hang");
}

// Trả về đúng dòng vừa ghi để modal ghép thẳng vào danh sách ghi chú — thêm
// một dòng chữ mà tải lại cả hồ sơ (đơn hàng, công nợ, thu chi) thì phí. Cũng
// không revalidate /khach-hang: danh sách không có cột nào hiện ghi chú.
export async function addCustomerNote(formData: FormData): Promise<CustomerNote | null> {
  const content = String(formData.get("content") ?? "").trim();
  if (!content) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("customer_notes")
    .insert({
      customer_id: String(formData.get("customer_id")),
      content,
      created_by: user?.email ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// Sổ địa chỉ là mảng jsonb trên customers (0026) nên mọi thay đổi đều là đọc
// cả mảng rồi ghi lại — khách có vài địa chỉ, không đáng một bảng riêng.
async function saveAddresses(
  id: string,
  change: (list: CustomerAddress[]) => CustomerAddress[]
) {
  const supabase = await createClient();
  const { data, error: readError } = await supabase
    .from("customers")
    .select("addresses")
    .eq("id", id)
    .single();
  if (readError) throw new Error(readError.message);

  const { error } = await supabase
    .from("customers")
    .update({ addresses: change(data?.addresses ?? []) })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/khach-hang");
}

// Sửa và xoá khớp theo chính chuỗi địa chỉ chứ không theo vị trí trong mảng:
// modal có thể đang xem danh sách cũ hơn dữ liệu thật.
export async function saveCustomerAddress(formData: FormData): Promise<CustomerAddress | null> {
  const field = (key: string) => String(formData.get(key) ?? "").trim();
  // Mockup tách "Địa chỉ" (tỉnh/quận/phường) và "Số nhà / Tên đường" nhưng nơi
  // dùng (form bán hàng, đơn hàng) chỉ có một ô địa chỉ — ghép lại khi lưu.
  const address = [field("street"), field("area")].filter(Boolean).join(", ");
  if (!address) return null;
  const entry = { address, name: field("name"), phone: field("phone") };

  const replacing = field("old_address");
  await saveAddresses(String(formData.get("customer_id")), (list) =>
    replacing ? list.map((a) => (a.address === replacing ? entry : a)) : [...list, entry]
  );
  return entry;
}

export async function deleteCustomerAddress(customerId: string, address: string) {
  await saveAddresses(customerId, (list) => list.filter((a) => a.address !== address));
}

export async function updateCustomerNote(id: string, content: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("customer_notes")
    .update({ content: content.trim() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteCustomerNote(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("customer_notes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export type CustomerNote = {
  id: string;
  content: string;
  created_by: string | null;
  created_at: string;
};

export type CustomerDetail = {
  orders: {
    id: string;
    code: string;
    status: string;
    order_date: string | null;
    total_amount: number;
    tags: string[];
    products: string;
  }[];
  debts: { code: string; name: string; kind: string; total: number; paid: number; due_date: string | null }[];
  debtSummary: { ordered: number; paid: number; balance: number };
  payments: {
    id: string;
    code: string;
    paid_at: string;
    direction: string;
    amount: number;
    note: string | null;
    orderCode: string | null;
  }[];
  notes: CustomerNote[];
  addresses: CustomerAddress[];
  referralCount: number;
};

// Modal hồ sơ tải dữ liệu lúc mở thay vì nhận sẵn từ trang danh sách: danh
// sách có bao nhiêu khách thì bấy nhiêu modal, nhồi đơn hàng + công nợ + thu
// chi của từng khách vào payload trang là tự phình lên vô ích khi người dùng
// chỉ mở một hồ sơ.
export async function getCustomerDetail(id: string): Promise<CustomerDetail> {
  const supabase = await createClient();

  const [customerRes, orderRes, debtRes, paymentRes, noteRes, referralRes] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).single(),
    supabase
      .from("orders")
      .select(
        "id, code, status, order_date, total_amount, tags, recipient_name, recipient_phone, recipient_address, customer_id, order_items(quantity, product_lots(products(name)))"
      )
      .eq("customer_id", id)
      .order("order_date", { ascending: false }),
    supabase.from("debts").select("*").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select("id, code, paid_at, direction, amount, note, orders(code)")
      .eq("customer_id", id)
      .order("paid_at", { ascending: false }),
    supabase
      .from("customer_notes")
      .select("*")
      .eq("customer_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("customers").select("id", { count: "exact", head: true }).eq("referred_by", id),
  ]);

  const customer = customerRes.data;
  const orders = orderRes.data ?? [];

  // Cộng thẳng các dòng đang hiện trong bảng Công nợ bên trên (trừ phiếu đã
  // huỷ) — tổng phải luôn khớp với chính bảng đó, không tính riêng theo một
  // nguồn khác (đơn hàng đã xác nhận) rồi lệch đi như trước.
  // Chỉ công nợ phải thu mới là khách còn nợ mình; phải trả là mình nợ khách.
  const activeDebts = (debtRes.data ?? []).filter((d) => d.status !== "da_huy" && d.kind === "phai_thu");
  const ordered = activeDebts.reduce((s: number, d: any) => s + Number(d.total_amount), 0);
  const paid = activeDebts.reduce((s: number, d: any) => s + Number(d.paid_amount), 0);

  return {
    orders: orders.map((o) => ({
      id: o.id,
      code: o.code,
      status: o.status,
      order_date: o.order_date,
      total_amount: Number(o.total_amount),
      tags: o.tags ?? [],
      products: orderProductSummary(o) || "—",
    })),
    debts: (debtRes.data ?? []).map((d) => ({
      code: d.code,
      name: d.name,
      kind: d.kind,
      total: Number(d.total_amount),
      paid: Number(d.paid_amount),
      due_date: d.due_date,
    })),
    debtSummary: { ordered, paid, balance: ordered - paid },
    payments: (paymentRes.data ?? []).map((p) => ({
      id: p.id,
      code: p.code,
      paid_at: p.paid_at,
      direction: p.direction,
      amount: Number(p.amount),
      note: p.note,
      orderCode: p.orders?.code ?? null,
    })),
    notes: noteRes.data ?? [],
    // "Địa chỉ" trong modal cũng là sổ địa chỉ mà form bán hàng đang dùng —
    // địa chỉ mặc định của khách cộng các địa chỉ đã từng nhận hàng.
    addresses: customer ? buildCustomerPicks([customer], orders)[0].addresses : [],
    referralCount: referralRes.count ?? 0,
  };
}
