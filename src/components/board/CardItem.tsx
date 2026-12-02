import { CSS } from "@dnd-kit/utilities";
import { useSortable } from "@dnd-kit/sortable";
import { useEffect, useState } from "react";
import { AlignLeft, Clock, ListChecks, Paperclip, MessageSquare } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { formatDueShort, formatStalledSince } from "@/lib/format";
import { cn } from "@/lib/cn";
import { LabelPill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { CardQuickActions } from "./CardQuickActions";
import type { Card } from "@/types/trello";

/** Re-renderiza a cada minuto (atualiza o badge de tempo parado). */
function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const COVER_COLORS: Record<string, string> = {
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
};

/** Badge de prazo estilo Trello (evidência: card-front-badges). */
export function DueBadge({ card }: { card: Card }) {
  if (!card.due) return null;
  const overdue = !card.dueComplete && new Date(card.due) < new Date();
  const complete = card.dueComplete;
  const color = complete ? "#519839" : overdue ? "#B04632" : "#44546F";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-xs",
        complete && "bg-[#519839] text-white",
        overdue && "bg-[#B04632] text-white",
        !complete && !overdue && "bg-[#F0F1F4] text-[#44546F]",
      )}
      style={!complete && !overdue ? { backgroundColor: "#F0F1F4" } : { backgroundColor: color }}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden>
        {complete ? (
          <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm-1.2 14.5l-3.8-3.8 1.4-1.4 2.4 2.4 5.4-5.4 1.4 1.4-6.8 6.8z" />
        ) : (
          <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 2a8 8 0 110 16 8 8 0 010-16zm-1 3h2v6h6v2H9l2-6V7z" />
        )}
      </svg>
      <span>{formatDueShort(card.due)}</span>
    </span>
  );
}

/** Badges do front do card (descrição, comentários, anexos, checklist, parado). */
function CardBadges({ card }: { card: Card }) {
  useNow();
  const b = card.badges;
  const pct = b.checkItems > 0 ? Math.round((b.checkItemsChecked / b.checkItems) * 100) : 0;
  const stalled = formatStalledSince(card.listEntries?.[card.idList]);
  return (
    <div data-testid="card-front-badges" className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {stalled && stalled !== "agora" && (
        <span
          className="inline-flex items-center gap-0.5 text-xs text-trello-faint"
          title={`Parado nesta coluna há ${stalled}`}
        >
          <Clock className="h-3.5 w-3.5" />
          {stalled}
        </span>
      )}
      {card.due && <DueBadge card={card} />}
      {b.description && (
        <span className="inline-flex items-center text-trello-faint" title="Este card tem descrição">
          <AlignLeft className="h-3.5 w-3.5" />
        </span>
      )}
      {b.comments > 0 && (
        <span className="inline-flex items-center gap-0.5 text-xs text-trello-faint" title={`${b.comments} comentários`}>
          <MessageSquare className="h-3.5 w-3.5" />
          {b.comments}
        </span>
      )}
      {b.attachments > 0 && (
        <span className="inline-flex items-center gap-0.5 text-xs text-trello-faint" title={`${b.attachments} anexos`}>
          <Paperclip className="h-3.5 w-3.5" />
          {b.attachments}
        </span>
      )}
      {b.checkItems > 0 && (
        <span
          className="inline-flex items-center gap-1 rounded-[3px] bg-[#F0F1F4] px-1.5 py-0.5 text-xs text-[#44546F]"
          title={`${b.checkItemsChecked}/${b.checkItems} itens concluídos`}
        >
          <ListChecks className="h-3.5 w-3.5" />
          {b.checkItemsChecked}/{b.checkItems}
        </span>
      )}
      {b.checkItems > 0 && (
        <span className="block h-1 w-full overflow-hidden rounded-full bg-[#DFE1E6]" title={`${pct}% concluído`}>
          <span
            className="block h-full rounded-full transition-all"
            style={{
              width: `${pct}%`,
              backgroundColor: pct === 100 ? "#519839" : "#0079BF",
            }}
          />
        </span>
      )}
    </div>
  );
}



export function CardItem({
  card,
  overlay = false,
  sortDisabled = false,
}: {
  card: Card;
  overlay?: boolean;
  sortDisabled?: boolean;
}) {
  const openCard = useUiStore((s) => s.openCard);
  const labels = useBoardStore((s) => s.board?.labels ?? []);
  const members = useBoardStore((s) => s.board?.members ?? []);
  const filtersActive = useUiStore((s) => s.labelFilter.length > 0 || s.search !== "");
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: "card", card },
    disabled: filtersActive || sortDisabled,
  });

  const coverColor = card.cover.color ? COVER_COLORS[card.cover.color] : null;
  const fullCover = card.cover.size === "full" && coverColor;

  return (
    <li
      ref={setNodeRef}
      style={overlay ? undefined : { transform: CSS.Transform.toString(transform), transition }}
      data-testid="trello-card"
      data-card-id={card.id}
    >
      <div
        {...attributes}
        {...listeners}
        onClick={() => !overlay && openCard(card.id)}
        className={cn(
          "group relative cursor-pointer rounded-lg border-b border-trello-border bg-trello-surface shadow-card transition-shadow hover:shadow-card-hover",
          overlay && "cursor-grabbing shadow-card-hover",
          isDragging && "opacity-40",
        )}
        style={fullCover ? { backgroundColor: coverColor ?? undefined, borderBottomColor: "transparent" } : undefined}
      >
        {/* Atalhos rápidos (canto superior direito) */}
        {!overlay && <CardQuickActions card={card} />}

        {/* Capa (cover) — normal: faixa colorida; full: fundo inteiro */}
        {coverColor && !fullCover && (
          <div className="h-8 rounded-t-lg" style={{ backgroundColor: coverColor }} />
        )}
        <div className={cn("px-2.5 pb-3", fullCover ? "pt-2" : coverColor ? "pt-1.5" : "pt-2")}>
          {card.idLabels.length > 0 && (
            <div className="mb-1.5 flex flex-wrap gap-1">
              {card.idLabels.map((id) => {
                const label = labels.find((l) => l.id === id);
                if (!label) return null;
                return <LabelPill key={id} name={label.name} color={label.color} />;
              })}
            </div>
          )}
          <p
            data-testid="card-name"
            className={cn(
              "whitespace-pre-wrap break-words text-sm font-medium leading-5",
              fullCover ? "text-white" : "text-trello-navy",
            )}
          >
            {card.name}
          </p>
          {(card.badges.description ||
            card.badges.comments > 0 ||
            card.badges.attachments > 0 ||
            card.badges.checkItems > 0 ||
            card.due ||
            card.backlogPriority != null ||
            card.idMembers.length > 0 ||
            (card.listEntries?.[card.idList] != null &&
              formatStalledSince(card.listEntries[card.idList]) !== "agora")) && (
            <div className="mt-1.5 flex items-end justify-between gap-1.5">
              <CardBadges card={card} />
              {/* Membros do card visíveis no front (gestão à vista) */}
              {card.idMembers.length > 0 && (
                <div
                  className="flex shrink-0 items-center -space-x-1.5"
                  title={card.idMembers
                    .map((id) => members.find((m) => m.id === id)?.fullName ?? "")
                    .filter(Boolean)
                    .join(", ")}
                >
                  {card.idMembers.slice(0, 3).map((id) => {
                    const m = members.find((x) => x.id === id);
                    if (!m) return null;
                    return (
                      <span key={id} className="rounded-full ring-2 ring-trello-surface">
                        <Avatar initials={m.initials} color={m.avatarColor} size="sm" />
                      </span>
                    );
                  })}
                  {card.idMembers.length > 3 && (
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-trello-list text-[10px] font-bold text-trello-muted ring-2 ring-trello-surface">
                      +{card.idMembers.length - 3}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
          {/* Prioridade definida pela posição no Backlog (P1 = mais crítico) */}
          {card.backlogPriority != null && (
            <div className="mt-1.5 flex items-center gap-1">
              <span
                className={cn(
                  "rounded-[3px] px-1.5 py-0.5 text-[11px] font-bold",
                  card.backlogPriority === 1
                    ? "bg-[#B04632] text-white"
                    : card.backlogPriority <= 3
                      ? "bg-[#D29034] text-white"
                      : "bg-[#F0F1F4] text-[#44546F]",
                )}
                title={`Prioridade P${card.backlogPriority} (posição no Backlog)`}
              >
                P{card.backlogPriority}
              </span>
              <span className="text-[11px] text-trello-faint">prioridade</span>
            </div>
          )}
        </div>
        {fullCover && (
          <div className="pointer-events-none absolute inset-0 rounded-lg bg-black/10" />
        )}
      </div>
    </li>
  );
}
