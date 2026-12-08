import { useState, type ReactNode } from "react";
import { Image, ImageOff } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBoardStore } from "@/store/board-store";
import { cn } from "@/lib/cn";
import type { Card, CoverColor } from "@/types/trello";

const COVER_COLORS: Record<CoverColor, string> = {
  blue: "#0079BF",
  green: "#519839",
  orange: "#D29034",
  purple: "#89609E",
  red: "#B04632",
  yellow: "#D9B51C",
  pink: "#CD5A91",
  lime: "#4BBF6B",
  sky: "#00AECC",
  black: "#344563",
  g_ocean: "linear-gradient(135deg, #0079BF 0%, #00AECC 100%)",
  g_sunset: "linear-gradient(135deg, #FF9F1A 0%, #EB5A46 100%)",
  g_forest: "linear-gradient(135deg, #519839 0%, #00C2E0 100%)",
  g_grape: "linear-gradient(135deg, #89609E 0%, #CD5A91 100%)",
  g_night: "linear-gradient(135deg, #1D2125 0%, #344563 100%)",
  g_aurora: "linear-gradient(135deg, #00C2E0 0%, #51E898 100%)",
};

const SOLID_COLORS = (Object.keys(COVER_COLORS) as CoverColor[]).filter((c) => !c.startsWith("g_"));
const GRADIENT_COLORS = (Object.keys(COVER_COLORS) as CoverColor[]).filter((c) => c.startsWith("g_"));

function coverStyle(color: CoverColor): React.CSSProperties {
  const value = COVER_COLORS[color];
  return value.includes("gradient(") ? { backgroundImage: value } : { backgroundColor: value };
}

/** Seletor de capa do card (cores + gradientes + tamanho normal/completa). */
export function CoverPickerPopover({ card, children }: { card: Card; children: ReactNode }) {
  const setCardCover = useBoardStore((s) => s.setCardCover);
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <p className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold text-trello-faint">
          <Image className="h-3.5 w-3.5" />
          Capa
        </p>
        <p className="px-2 text-[11px] font-medium uppercase tracking-wide text-trello-faint">Cores</p>
        <div className="grid grid-cols-5 gap-1.5 p-2">
          {SOLID_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => {
                setCardCover(card.id, { color, idAttachment: null });
                setOpen(false);
              }}
              className={cn(
                "h-8 rounded-lg transition-transform hover:scale-105",
                card.cover.color === color && "ring-2 ring-trello-blue ring-offset-2",
              )}
              style={coverStyle(color)}
              aria-label={color}
            />
          ))}
        </div>
        <p className="px-2 text-[11px] font-medium uppercase tracking-wide text-trello-faint">Gradientes</p>
        <div className="grid grid-cols-3 gap-1.5 p-2">
          {GRADIENT_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => {
                setCardCover(card.id, { color, idAttachment: null });
                setOpen(false);
              }}
              className={cn(
                "h-10 rounded-lg transition-transform hover:scale-105",
                card.cover.color === color && "ring-2 ring-trello-blue ring-offset-2",
              )}
              style={coverStyle(color)}
              aria-label={color}
            />
          ))}
          <button
            onClick={() => {
              setCardCover(card.id, { color: null, idAttachment: null });
              setOpen(false);
            }}
            className="grid h-10 place-items-center rounded-lg bg-black/5 text-trello-faint hover:bg-black/10"
            title="Remover capa"
          >
            <ImageOff className="h-4 w-4" />
          </button>
        </div>
        {card.cover.color && (
          <div className="flex flex-col gap-1 border-t border-black/10 p-2">
            <p className="text-xs font-semibold text-trello-muted">Tamanho</p>
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  setCardCover(card.id, { size: "normal" });
                  setOpen(false);
                }}
                className={cn(
                  "flex-1 rounded-md border px-2 py-1.5 text-xs",
                  card.cover.size === "normal"
                    ? "border-trello-blue bg-trello-blue/10 text-trello-blue"
                    : "border-black/10 text-trello-muted hover:bg-black/5",
                )}
              >
                Normal
              </button>
              <button
                onClick={() => {
                  setCardCover(card.id, { size: "full" });
                  setOpen(false);
                }}
                className={cn(
                  "flex-1 rounded-md border px-2 py-1.5 text-xs",
                  card.cover.size === "full"
                    ? "border-trello-blue bg-trello-blue/10 text-trello-blue"
                    : "border-black/10 text-trello-muted hover:bg-black/5",
                )}
              >
                Completa
              </button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
