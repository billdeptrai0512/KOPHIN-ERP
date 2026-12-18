// order_items lưu theo *lô* — 1 dòng khách đặt có thể trải nhiều lô do FIFO —
// nên phải gộp theo tên sản phẩm, không thì cùng 1 sản phẩm hiện 2-3 lần. Luật
// gộp này dùng ở cả cột "Sản phẩm" của /don-hang lẫn tab "Mua hàng" trong modal
// hồ sơ khách, để hai chỗ không đếm lệch nhau.
export function orderProductLines(order: {
  order_items?: { quantity: number | string; product_lots?: { products?: { name?: string } | null } | null; product_variant_id?: string | null }[] | null;
}, labels?: Map<string, string>): [string, number][] {
  const byProduct = new Map<string, number>();
  for (const item of order.order_items ?? []) {
    const label = labels?.get(item.product_variant_id ?? "");
    const name = (item.product_lots?.products?.name ?? "—") + (label ? ` - ${label}` : "");
    byProduct.set(name, (byProduct.get(name) ?? 0) + Number(item.quantity));
  }
  return [...byProduct.entries()];
}

export function orderProductSummary(order: Parameters<typeof orderProductLines>[0]): string {
  return orderProductLines(order)
    .map(([name, qty]) => `${name} x ${qty}`)
    .join(", ");
}
