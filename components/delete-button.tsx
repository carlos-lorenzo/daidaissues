"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DeleteButtonProps {
  endpoint: string;
  redirectTo: string;
  confirmMessage?: string;
  label?: string;
}

export function DeleteButton({ endpoint, redirectTo, confirmMessage, label = "Eliminar" }: DeleteButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleDelete() {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setPending(true);
    await fetch(endpoint, { method: "DELETE" });
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <Button type="button" variant="ghost" onClick={handleDelete} disabled={pending}>
      <Trash2 size={14} /> {label}
    </Button>
  );
}
