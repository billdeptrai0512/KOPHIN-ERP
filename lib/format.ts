export const vnd = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    Number(n ?? 0)
  );

export const num = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("vi-VN").format(Number(n ?? 0));

export const vndate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("vi-VN") : "—";

export const vndatetime = (d: Date = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};
