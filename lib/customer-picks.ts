type CustomerRow = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
};
type OrderRow = {
  customer_id: string;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  recipient_address?: string | null;
};

export type CustomerPick = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  // "Địa chỉ cũ" của Pancake: các địa chỉ khách này đã từng nhận hàng. Chưa có
  // sổ địa chỉ riêng nên gom từ địa chỉ mặc định + recipient_address các đơn cũ.
  addresses: { address: string; name: string; phone: string }[];
};

export function buildCustomerPicks(customers: CustomerRow[], orders: OrderRow[] = []): CustomerPick[] {
  const addressesByCustomer = new Map<string, CustomerPick["addresses"]>();
  for (const o of orders) {
    const address = o.recipient_address?.trim();
    if (!address) continue;
    const list = addressesByCustomer.get(o.customer_id) ?? [];
    // Cùng địa chỉ đặt nhiều lần chỉ hiện 1 dòng.
    if (!list.some((a) => a.address === address)) {
      list.push({ address, name: o.recipient_name ?? "", phone: o.recipient_phone ?? "" });
    }
    addressesByCustomer.set(o.customer_id, list);
  }

  return customers.map((c) => {
    const fromOrders = addressesByCustomer.get(c.id) ?? [];
    const own = c.address?.trim();
    const addresses =
      own && !fromOrders.some((a) => a.address === own)
        ? [{ address: own, name: c.name, phone: c.phone ?? "" }, ...fromOrders]
        : fromOrders;

    return {
      id: c.id,
      name: c.name,
      phone: c.phone ?? "",
      email: c.email ?? "",
      address: own ?? "",
      addresses,
    };
  });
}
