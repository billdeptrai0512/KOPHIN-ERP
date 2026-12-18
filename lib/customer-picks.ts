import { DONE_STATUSES } from "@/lib/orderStatus";

// Một dòng đầy đủ của bảng customers. Khai báo ở lib chứ không ở component để
// modal hồ sơ (client) và các trang server cùng dùng một kiểu.
export type CustomerAddress = {
  address: string;
  name: string;
  phone: string;
  // Dòng do người dùng tự thêm (nằm trong customers.addresses) — chỉ những dòng
  // này mới sửa/xoá được, còn địa chỉ mặc định và địa chỉ suy từ đơn cũ thì không.
  saved?: boolean;
};

export type CustomerRecord = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  // Sổ địa chỉ nhập tay (nút + ở thẻ "Địa chỉ" của modal hồ sơ).
  addresses: CustomerAddress[] | null;
  cccd: string | null;
  gender: string | null;
  customer_type: string;
  status: string;
  level: string | null;
  level_discount: boolean;
  assigned_staff_id: string | null;
  birthday: string | null;
  referral_code: string;
  tags: string[] | null;
  sources: string[] | null;
  created_by: string | null;
  invoice_company_name: string | null;
  invoice_tax_code: string | null;
  invoice_address: string | null;
};

type OrderRow = {
  customer_id: string | null;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  recipient_address?: string | null;
  // Bắt buộc, không optional: hàm này từng đoán xem caller có select status
  // hay không rồi âm thầm trả thống kê toàn 0 — số 0 giả hiện lên thẻ khách y
  // như số thật. Để required thì TypeScript bắt từng call site phải select đủ.
  status: string;
  total_amount: number | string;
  order_date: string;
};

// Thống kê mua hàng của một khách, gộp từ đơn chưa huỷ.
export type CustomerStats = {
  // spentShipped: tiền từ đơn đã giao — thẻ khách trong form bán hàng dùng số
  // này, giống Pancake (khách mới đặt 1 đơn chưa giao thì "Tổng 0 ₫ · Thành
  // công 0/1 đơn"). spentAll: cả đơn chưa giao — cột "Số tiền đã chi" ở danh
  // sách Khách hàng dùng số này. Hai cột khác nghĩa nên giữ cả hai, nhưng chỉ
  // duyệt orders một lượt.
  spentShipped: number;
  spentAll: number;
  success: number;
  orders: number;
  lastOrderDate: string | null;
};

export type CustomerPick = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  // "Địa chỉ cũ" của Pancake: địa chỉ mặc định + sổ địa chỉ nhập tay + các địa
  // chỉ khách này đã từng nhận hàng.
  addresses: CustomerAddress[];
  stats: CustomerStats;
  // Cả dòng customers, để thẻ khách mở thẳng được modal hồ sơ.
  record: CustomerRecord;
};

// Gợi ý cho ô "Cấp độ" trong modal hồ sơ: chưa có bảng cấp độ riêng (level là
// text tự do, xem 0023) nên gom từ chính các cấp đã đặt. Dùng chung cho mọi
// trang mở được modal khách.
export function customerLevels(customers: { level?: string | null }[]): string[] {
  return [...new Set(customers.map((c) => c.level).filter(Boolean))] as string[];
}

const emptyStats = (): CustomerStats => ({
  spentShipped: 0,
  spentAll: 0,
  success: 0,
  orders: 0,
  lastOrderDate: null,
});

export function buildCustomerPicks(
  customers: CustomerRecord[],
  orders: OrderRow[] = []
): CustomerPick[] {
  const addressesByCustomer = new Map<string, CustomerPick["addresses"]>();
  const statsByCustomer = new Map<string, CustomerStats>();

  for (const o of orders) {
    if (!o.customer_id) continue; // đơn chưa gán khách
    const address = o.recipient_address?.trim();
    if (address) {
      const list = addressesByCustomer.get(o.customer_id) ?? [];
      // Cùng địa chỉ đặt nhiều lần chỉ hiện 1 dòng.
      if (!list.some((a) => a.address === address)) {
        list.push({ address, name: o.recipient_name ?? "", phone: o.recipient_phone ?? "" });
      }
      addressesByCustomer.set(o.customer_id, list);
    }

    if (o.status === "cancelled") continue;
    const s = statsByCustomer.get(o.customer_id) ?? emptyStats();
    s.orders++;
    s.spentAll += Number(o.total_amount);
    if (DONE_STATUSES.includes(o.status)) {
      s.success++;
      s.spentShipped += Number(o.total_amount);
    }
    if (!s.lastOrderDate || o.order_date > s.lastOrderDate) s.lastOrderDate = o.order_date;
    statsByCustomer.set(o.customer_id, s);
  }

  return customers.map((c) => {
    const fromOrders = addressesByCustomer.get(c.id) ?? [];
    const own = c.address?.trim();
    const all = [
      ...(own ? [{ address: own, name: c.name, phone: c.phone ?? "" }] : []),
      ...(c.addresses ?? []).map((a) => ({ ...a, saved: true })),
      ...fromOrders,
    ];
    // Cùng một địa chỉ có thể tới từ cả ba nguồn — giữ lần xuất hiện đầu.
    const addresses = all.filter((a, i) => all.findIndex((b) => b.address === a.address) === i);

    return {
      id: c.id,
      name: c.name,
      phone: c.phone ?? "",
      email: c.email ?? "",
      address: own ?? "",
      addresses,
      stats: statsByCustomer.get(c.id) ?? emptyStats(),
      record: c,
    };
  });
}
