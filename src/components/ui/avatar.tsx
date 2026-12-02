import { cn } from "@/lib/cn";

export function Avatar({
  initials,
  color,
  size = "md",
  title,
}: {
  initials: string;
  color: string;
  size?: "sm" | "md";
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-grid shrink-0 select-none place-items-center rounded-full font-bold text-white",
        size === "sm" ? "h-6 w-6 text-[10px]" : "h-8 w-8 text-xs",
      )}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  );
}
