"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      onClick={handleLogout}
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-foreground-muted transition hover:bg-background-elevated-2 hover:text-foreground disabled:opacity-50"
    >
      <LogOut size={14} />
      Salir
    </button>
  );
}
