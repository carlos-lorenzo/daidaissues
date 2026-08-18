import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

/**
 * Renders Markdown from the copilot's answer (lists, bold, headings, code)
 * with the dark theme's tokens instead of Tailwind Typography's `prose`
 * plugin — keeps this to one small mapping rather than another dependency
 * plus a Tailwind v4 plugin config.
 */
const components: Components = {
  p: ({ className, ...props }) => <p className={cn("mb-2 last:mb-0", className)} {...props} />,
  ul: ({ className, ...props }) => (
    <ul className={cn("mb-2 list-disc space-y-1 pl-5 last:mb-0", className)} {...props} />
  ),
  ol: ({ className, ...props }) => (
    <ol className={cn("mb-2 list-decimal space-y-1 pl-5 last:mb-0", className)} {...props} />
  ),
  li: ({ className, ...props }) => <li className={cn("leading-relaxed", className)} {...props} />,
  strong: ({ className, ...props }) => <strong className={cn("font-semibold text-foreground", className)} {...props} />,
  h1: ({ className, ...props }) => <h1 className={cn("mt-4 mb-2 text-base font-semibold text-foreground", className)} {...props} />,
  h2: ({ className, ...props }) => <h2 className={cn("mt-4 mb-2 text-sm font-semibold text-foreground", className)} {...props} />,
  h3: ({ className, ...props }) => <h3 className={cn("mt-3 mb-1.5 text-sm font-semibold text-foreground", className)} {...props} />,
  a: ({ className, ...props }) => (
    <a className={cn("text-accent underline underline-offset-2 hover:text-accent-strong", className)} target="_blank" rel="noreferrer" {...props} />
  ),
  code: ({ className, ...props }) => (
    <code className={cn("rounded bg-background-elevated-2 px-1 py-0.5 font-mono text-xs text-foreground", className)} {...props} />
  ),
  pre: ({ className, ...props }) => (
    <pre className={cn("mb-2 overflow-x-auto rounded-md bg-background-elevated-2 p-3 font-mono text-xs last:mb-0", className)} {...props} />
  ),
  blockquote: ({ className, ...props }) => (
    <blockquote className={cn("border-l-2 border-border pl-3 text-foreground-muted", className)} {...props} />
  ),
  hr: ({ className, ...props }) => <hr className={cn("my-3 border-border", className)} {...props} />,
};

export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-sm leading-relaxed text-foreground">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
