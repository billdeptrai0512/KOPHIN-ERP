// Hiện ngay khi bấm chuyển trang, thay vì đứng im chờ server truy vấn xong.
export default function Loading() {
  return (
    <div role="status" aria-label="Đang tải" className="animate-pulse space-y-3">
      <div className="h-8 w-1/3 rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-muted" />
        ))}
      </div>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-12 rounded-xl bg-muted" />
      ))}
    </div>
  );
}
