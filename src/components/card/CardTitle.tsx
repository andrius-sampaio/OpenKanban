import { useEffect, useRef, useState } from "react";
import { CreditCard } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import type { Card } from "@/types/trello";

/** Título do card (textarea auto-ajustável, como no card back do Trello). */
export function CardTitle({ card }: { card: Card }) {
  const updateCard = useBoardStore((s) => s.updateCard);
  const [value, setValue] = useState(card.name);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setValue(card.name);
  }, [card.id, card.name]);

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(resize, [value]);

  return (
    <div className="flex items-start gap-2">
      <CreditCard className="mt-2 h-4 w-4 shrink-0 text-trello-faint" aria-hidden />
      <textarea
        ref={ref}
        data-testid="card-back-title-input"
        value={value}
        rows={1}
        onChange={(e) => {
          setValue(e.target.value);
          resize();
        }}
        onBlur={() => {
          const trimmed = value.trim();
          if (trimmed && trimmed !== card.name) updateCard(card.id, { name: trimmed });
          else if (!trimmed) setValue(card.name);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            (e.target as HTMLTextAreaElement).blur();
          }
        }}
        className="w-full resize-none overflow-hidden bg-transparent text-lg font-semibold leading-6 text-trello-navy outline-none placeholder:text-trello-faint"
        placeholder="Título do card"
      />
    </div>
  );
}
