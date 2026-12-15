// Quay lại bằng lịch sử để giữ bộ lọc của danh sách; mở thẳng URL thì về `fallback`.
export function backOr(router: { back(): void; push(href: string): void }, fallback: string) {
  if (window.history.length > 1) router.back();
  else router.push(fallback);
}
