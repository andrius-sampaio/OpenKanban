import * as React from "react";
import { cn } from "@/lib/cn";
import type { LabelColor } from "@/types/trello";

export const LABEL_COLORS: Record<LabelColor, string> = {
  green: "#61BD4F",
  yellow: "#F2D600",
  orange: "#FF9F1A",
  red: "#EB5A46",
  purple: "#C377E0",
  blue: "#0079BF",
  sky: "#00C2E0",
  lime: "#51E898",
  pink: "#FF78CB",
  black: "#355263",
};

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "outline";
}

export type { BadgeProps };

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold transition-colors",
        variant === "default" && "bg-trello-blue/10 text-trello-blue",
        variant === "outline" && "border border-black/10 text-trello-muted",
        className,
      )}
      {...props}
    />
  );
}

/** Etiqueta colorida estilo Trello (pill com texto ou ponto). */
export function LabelPill({
  name,
  color,
  compact = false,
  className,
}: {
  name: string;
  color: LabelColor;
  compact?: boolean;
  className?: string;
}) {
  const bg = LABEL_COLORS[color];
  if (compact) {
    return (
      <span
        title={name}
        className={cn("inline-block h-3 w-10 rounded-full", className)}
        style={{ backgroundColor: bg }}
      />
    );
  }
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-[3px] px-2 py-0.5 text-xs font-bold leading-4",
        className,
      )}
      style={{ backgroundColor: bg, color: isLight(color) ? "#172B4D" : "#FFFFFF" }}
    >
      <span className="truncate">{name || "\u00A0"}</span>
    </span>
  );
}

function isLight(color: LabelColor): boolean {
  return ["green", "yellow", "orange", "sky", "lime", "pink"].includes(color);
}

export { Badge };
