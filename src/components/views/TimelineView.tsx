import { useState } from "react";
import { addDays, format, isToday, parseISO, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useBoardStore, orderedCards } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { useVisibleCards } from "@/hooks/useVisibleCards";
import { LABEL_COLORS } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { Card } from "@/types/trello";

const DAY_COUNT = 14;

/**
 * Linha do tempo por lista (simulação da view Timeline do Trello).
 * Evidência (REA): view `timeline` reutiliza os dados do board com campos
 * `start`/`due` dos cards.
 */
export function TimelineView() {
  const lists = useBoardStore((s) => s.lists);
  const labels = useBoardStore((s) => s.board?.labels ?? []);
  const openCard = useUiStore((s) => s.openCard);
  const visibleCards = useVisibleCards();
  const [rangeStart] = useState(() => startOfDay(new Date()));

  const days = Array.from({ length: DAY_COUNT }, (_, i) => addDays(rangeStart, i));
  const openLists = lists.filter((l) => !l.closed);

  const cardSpan = (card: Card): { startIdx: number; endIdx: number } | null => {
    if (!card.due && !card.start) return null;
    const begin = card.start ? parseISO(card.start) : parseISO(card.due!);
    const end = card.due ? parseISO(card.due) : parseISO(card.start!);
    let startIdx = Math.round((startOfDay(begin).getTime() - rangeStart.getTime()) / 86400000);
    let endIdx = Math.round((startOfDay(end).getTime() - rangeStart.getTime()) / 86400000);
    if (endIdx < 0 || startIdx >= DAY_COUNT) return null;
    startIdx = Math.max(0, startIdx);
    endIdx = Math.min(DAY_COUNT - 1, endIdx);
    return { startIdx, endIdx };
  };

  return (
    <div className="h-full overflow-auto p-3">
      <div className="min-w-max rounded-xl bg-white shadow-list">
        {/* Cabeçalho de dias */}
        <div className="sticky top-0 z-10 grid border-b border-black/10 bg-white" style={{ gridTemplateColumns: `180px repeat(${DAY_COUNT}, minmax(96px, 1fr))` }}>
          <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-trello-faint">
            Lista
          </div>
          {days.map((day) => (
            <div
              key={day.toISOString()}
              className={cn(
                "border-l border-black/5 px-2 py-2 text-center",
                isToday(day) && "bg-trello-blue/10",
              )}
            >
              <p className={cn("text-[10px] font-semibold uppercase text-trello-faint", isToday(day) && "text-trello-blue")}>
                {format(day, "EEE", { locale: ptBR })}
              </p>
              <p className={cn("text-sm font-semibold text-trello-navy", isToday(day) && "text-trello-blue")}>
                {format(day, "d")}
              </p>
            </div>
          ))}
        </div>

        {/* Linhas por lista */}
        {openLists.map((list) => {
          const cards = orderedCards(visibleCards, list.id);
          return (
            <div
              key={list.id}
              className="grid min-h-[64px] items-start border-b border-black/5"
              style={{ gridTemplateColumns: `180px repeat(${DAY_COUNT}, minmax(96px, 1fr))` }}
            >
              <div className="sticky left-0 z-[5] flex h-full flex-col justify-start bg-white px-3 py-2">
                <p className="truncate text-sm font-semibold text-trello-navy">{list.name}</p>
                <p className="text-xs text-trello-faint">{cards.length} card(s)</p>
              </div>
              {cards.map((card) => {
                const span = cardSpan(card);
                if (!span) return null;
                const color = card.idLabels[0]
                  ? LABEL_COLORS[
                      (labels.find((l) => l.id === card.idLabels[0])?.color as keyof typeof LABEL_COLORS) ?? "blue"
                    ]
                  : "#0079BF";
                return (
                  <div
                    key={card.id}
                    className="relative row-span-1"
                    style={{
                      gridColumn: `${span.startIdx + 2} / span ${span.endIdx - span.startIdx + 1}`,
                      gridRow: 1,
                    }}
                  >
                    <button
                      onClick={() => openCard(card.id)}
                      className="mt-2 flex w-full items-center gap-1 truncate rounded-md px-2 py-1 text-left text-xs font-medium text-white shadow-card transition-transform hover:scale-[1.02]"
                      style={{ backgroundColor: color }}
                      title={card.name}
                    >
                      <span className="truncate">{card.name}</span>
                    </button>
                  </div>
                );
              })}
              {cards.filter((c) => cardSpan(c)).length === 0 && (
                <div
                  className="col-span-full row-span-1 py-2 text-center text-xs text-trello-faint"
                  style={{ gridColumn: `2 / span ${DAY_COUNT}` }}
                >
                  Nenhum card com datas nesta lista.
                </div>
              )}
            </div>
          );
        })}

        {/* Cards sem data (informativo) */}
        <div className="grid" style={{ gridTemplateColumns: `180px repeat(${DAY_COUNT}, minmax(96px, 1fr))` }}>
          <div className="px-3 py-2 text-xs font-semibold text-trello-faint">Sem data</div>
          <div className="flex flex-wrap gap-1.5 py-2" style={{ gridColumn: `2 / span ${DAY_COUNT}` }}>
            {visibleCards
              .filter((c) => !c.due && !c.start)
              .slice(0, 12)
              .map((card) => (
                <button
                  key={card.id}
                  onClick={() => openCard(card.id)}
                  className="rounded-md bg-trello-list px-2 py-1 text-xs text-trello-muted hover:bg-trello-listHover"
                >
                  {card.name}
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
