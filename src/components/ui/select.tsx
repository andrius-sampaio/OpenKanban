import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/** Select nativo estilizado (estética shadcn). */
export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <span className={cn("relative inline-flex w-full", className)}>
    <select
      ref={ref}
      className="h-9 w-full appearance-none rounded-md border border-black/10 bg-white pl-3 pr-8 text-sm text-trello-navy shadow-sm outline-none focus:ring-2 focus:ring-trello-blue/50 disabled:opacity-50"
      {...props}
    >
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-trello-faint" />
  </span>
));
Select.displayName = "Select";
