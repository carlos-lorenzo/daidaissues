import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class names AND resolves conflicting Tailwind utilities from the
 * same category (e.g. `w-full` vs `w-48`) by keeping the last one — plain
 * string concatenation left that to Tailwind's generated stylesheet order,
 * which doesn't follow the order classes appear in the `class` attribute
 * and silently produced wrong layouts (see components/ui/form.tsx usage).
 */
export function cn(...classes: ClassValue[]): string {
  return twMerge(clsx(...classes));
}
