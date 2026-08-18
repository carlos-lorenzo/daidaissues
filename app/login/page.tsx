import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-background-elevated font-mono text-accent">
            &gt;_
          </div>
          <h1 className="text-lg font-semibold text-foreground">Banco de Experiencia de Hardware</h1>
          <p className="mt-1 text-sm text-foreground-muted">Copilot de laboratorio del equipo</p>
        </div>

        <Suspense fallback={<div className="h-[140px] rounded-lg border border-border bg-background-elevated" />}>
          <LoginForm />
        </Suspense>

        <p className="mt-4 text-center text-xs text-foreground-subtle">
          Acceso restringido al equipo. Contacta a un compañero si no tienes la contraseña.
        </p>
      </div>
    </main>
  );
}
