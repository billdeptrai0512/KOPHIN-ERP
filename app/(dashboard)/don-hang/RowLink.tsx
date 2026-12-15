"use client";

import { useRouter } from "next/navigation";
import { Slot } from "radix-ui";

// Bấm cả dòng là sang trang chi tiết đơn. Link/nút/ô tick trong dòng tự lo việc của nó.
export function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Slot.Root
      onClick={(e: React.MouseEvent) => {
        if (!(e.target as Element).closest("a,button,input,select,label")) router.push(href);
      }}
    >
      {children}
    </Slot.Root>
  );
}
