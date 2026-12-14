"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

// Kéo mép phải tiêu đề cột để đổi độ rộng (nhấp đúp để về mặc định), kéo cả
// tiêu đề thả lên cột khác để đổi chỗ. Lưu cookie dt-<tableId>; DataTable đọc
// lại qua prop `layout` nên lần tải sau render đúng luôn.
// Phản hồi: vạch xanh chỉ chỗ thả / mép đang kéo, cột đang kéo mờ đi, nhãn độ
// rộng khi kéo mép, bảng mờ nhẹ trong lúc áp thứ tự mới.
export function TableLayoutControls({ tableId }: { tableId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const root = document.getElementById(`dt-${tableId}`);
    if (!root) return;
    const cookieName = `dt-${tableId}`;
    const read = () => {
      try {
        const raw = document.cookie.split("; ").find((c) => c.startsWith(cookieName + "="));
        return raw ? JSON.parse(decodeURIComponent(raw.slice(cookieName.length + 1))) : {};
      } catch {
        return {};
      }
    };
    const write = (layout: { o?: string[]; w?: Record<string, number> }) => {
      document.cookie = `${cookieName}=${encodeURIComponent(JSON.stringify(layout))}; path=/; max-age=31536000; samesite=lax`;
    };
    const sel = (label: string) => `[data-label="${CSS.escape(label)}"]`;
    const cells = (label: string) => root.querySelectorAll<HTMLElement>(`th${sel(label)} > div, td${sel(label)} > div`);
    const columnCells = (label: string) => root.querySelectorAll<HTMLElement>(`th${sel(label)}, td${sel(label)}`);
    const order = () =>
      [...root.querySelectorAll<HTMLElement>("thead th[draggable=true]")].map((th) => th.dataset.label!);

    // Vạch dọc xanh: chỗ sẽ thả cột, hoặc mép cột đang đổi độ rộng.
    const guide = document.createElement("div");
    guide.className = "pointer-events-none absolute top-0 z-30 hidden w-0.5 rounded-full bg-primary";
    const badge = document.createElement("div");
    badge.className =
      "pointer-events-none absolute top-1 z-30 hidden rounded bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground tabular-nums";
    root.append(guide, badge);
    const showGuide = (x: number) => {
      guide.style.left = `${x - 1}px`;
      guide.style.height = `${root.querySelector("table")!.offsetHeight}px`;
      guide.classList.remove("hidden");
    };
    const hideGuide = () => {
      guide.classList.add("hidden");
      badge.classList.add("hidden");
    };

    let drag: { label: string; th: HTMLElement; x: number; w: number } | null = null;
    let width = 0;

    const onDown = (e: PointerEvent) => {
      const handle = (e.target as HTMLElement).closest<HTMLElement>("[data-resize]");
      if (!handle) return;
      const th = handle.closest("th")!;
      e.preventDefault();
      th.draggable = false;
      drag = { label: th.dataset.label!, th, x: e.clientX, w: th.getBoundingClientRect().width - 32 };
      width = drag.w;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      th.classList.add("bg-primary/10");
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      width = Math.max(40, Math.round(drag.w + e.clientX - drag.x));
      cells(drag.label).forEach((d) => {
        d.style.width = d.style.minWidth = d.style.maxWidth = `${width}px`;
      });
      const right = drag.th.offsetLeft + drag.th.offsetWidth;
      showGuide(right);
      badge.textContent = `${width}px`;
      badge.style.left = `${right + 6}px`;
      badge.classList.remove("hidden");
    };
    const onUp = () => {
      if (!drag) return;
      const l = read();
      write({ ...l, w: { ...l.w, [drag.label]: width } });
      drag.th.draggable = true;
      drag.th.classList.remove("bg-primary/10");
      drag = null;
      document.body.style.cursor = document.body.style.userSelect = "";
      hideGuide();
    };
    const onDbl = (e: MouseEvent) => {
      const th = (e.target as HTMLElement).closest("[data-resize]")?.closest("th");
      if (!th) return;
      const l = read();
      delete l.w?.[th.dataset.label!];
      write(l);
      cells(th.dataset.label!).forEach((d) => (d.style.width = d.style.minWidth = d.style.maxWidth = ""));
    };

    let moving = "";
    // Thả ở nửa trái cột đích thì chèn trước, nửa phải thì chèn sau.
    const target = (e: DragEvent) => {
      const th = (e.target as HTMLElement).closest<HTMLElement>("th[draggable=true]");
      if (!th || !moving) return null;
      const r = th.getBoundingClientRect();
      return { th, after: e.clientX > r.left + r.width / 2 };
    };
    const onDragStart = (e: DragEvent) => {
      const th = (e.target as HTMLElement).closest<HTMLElement>("th[draggable=true]");
      if (!th) return;
      moving = th.dataset.label!;
      e.dataTransfer!.effectAllowed = "move";
      e.dataTransfer!.setDragImage(th, e.offsetX, e.offsetY);
      // Mờ cột sau khi trình duyệt đã chụp ảnh kéo, không thì ảnh kéo cũng mờ.
      requestAnimationFrame(() => columnCells(moving).forEach((c) => c.classList.add("opacity-40")));
    };
    const onDragOver = (e: DragEvent) => {
      const t = target(e);
      if (!t) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = "move";
      showGuide(t.th.offsetLeft + (t.after ? t.th.offsetWidth : 0));
    };
    const onDragEnd = () => {
      if (moving) columnCells(moving).forEach((c) => c.classList.remove("opacity-40"));
      moving = "";
      hideGuide();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!root.contains(e.relatedTarget as Node)) hideGuide();
    };
    const onDrop = (e: DragEvent) => {
      const t = target(e);
      if (!t) return;
      e.preventDefault();
      const src = moving;
      onDragEnd();
      if (t.th.dataset.label === src) return;
      const next = order().filter((l) => l !== src);
      next.splice(next.indexOf(t.th.dataset.label!) + (t.after ? 1 : 0), 0, src);
      write({ ...read(), o: next });
      startTransition(() => router.refresh());
    };

    root.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    root.addEventListener("dblclick", onDbl);
    root.addEventListener("dragstart", onDragStart);
    root.addEventListener("dragover", onDragOver);
    root.addEventListener("dragleave", onDragLeave);
    root.addEventListener("dragend", onDragEnd);
    root.addEventListener("drop", onDrop);
    return () => {
      guide.remove();
      badge.remove();
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      root.removeEventListener("dblclick", onDbl);
      root.removeEventListener("dragstart", onDragStart);
      root.removeEventListener("dragover", onDragOver);
      root.removeEventListener("dragleave", onDragLeave);
      root.removeEventListener("dragend", onDragEnd);
      root.removeEventListener("drop", onDrop);
    };
  }, [tableId, router]);

  // Đang áp thứ tự cột mới từ server: phủ mờ để biết thao tác đã nhận.
  return pending ? <div className="pointer-events-none absolute inset-0 z-40 animate-pulse bg-card/50" /> : null;
}
