import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-lg border border-border bg-background-elevated p-5", className)}
      {...props}
    />
  );
}

export function Badge({
  className,
  tone = "default",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: "default" | "accent" | "warning" | "danger" }) {
  const toneClasses = {
    default: "border-border text-foreground-muted",
    accent: "border-accent/40 text-accent bg-accent/10",
    warning: "border-warning/40 text-warning bg-warning/10",
    danger: "border-danger/40 text-danger bg-danger/10",
  }[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        toneClasses,
        className
      )}
      {...props}
    />
  );
}
