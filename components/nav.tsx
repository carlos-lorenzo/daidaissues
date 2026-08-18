import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";

const links = [
  { href: "/", label: "Inicio" },
  { href: "/logs", label: "Registros" },
  { href: "/search", label: "Copilot" },
  { href: "/projects", label: "Proyectos" },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm text-foreground">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded border border-border text-accent">
            &gt;_
          </span>
          Banco de Experiencia
        </Link>

        <nav className="flex items-center gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-2.5 py-1.5 text-sm text-foreground-muted transition hover:bg-background-elevated-2 hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
          <div className="ml-2 h-5 w-px bg-border" />
          <LogoutButton />
        </nav>
      </div>
    </header>
  );
}
