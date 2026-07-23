"use client";

import { useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { toggleProductActive } from "./actions";

export function ProductActiveToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, startTransition] = useTransition();

  return (
    <Switch
      checked={active}
      disabled={pending}
      onChange={() => startTransition(() => toggleProductActive(id, !active))}
    />
  );
}
