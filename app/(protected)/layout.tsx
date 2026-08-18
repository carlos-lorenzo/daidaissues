import type { ReactNode } from "react";
import { Nav } from "@/components/nav";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
