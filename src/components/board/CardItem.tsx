import { CSS } from "@dnd-kit/utilities";
import { useSortable } from "@dnd-kit/sortable";
import { useEffect, useState } from "react";
import { AlignLeft, Check, Clock, ListChecks, Paperclip, MessageSquare } from "lucide-react";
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
  g_ocean: "linear-gradient(135deg, #0079BF 0%, #00AECC 100%)",
  g_sunset: "linear-gradient(135deg, #FF9F1A 0%, #EB5A46 100%)",
  g_forest: "linear-gradient(135deg, #519839 0%, #00C2E0 100%)",
  g_grape: "linear-gradient(135deg, #89609E 0%, #CD5A91 100%)",
  g_night: "linear-gradient(135deg, #1D2125 0%, #344563 100%)",
  g_aurora: "linear-gradient(135deg, #00C2E0 0%, #51E898 100%)",
};

function coverStyle(value: string): React.CSSProperties {
  return value.includes("gradient(") ? { backgroundImage: value } : { backgroundColor: value };
}

/** Escala térmica para prioridade do Backlog: P1 quente/forte -> frias/fracas. */
function priorityBadgeStyle(priority: number): React.CSSProperties {
  // Normaliza: P1 = 0 (quente), prioridades maiores tendem a 1 (frio)
  const t = Math.min(Math.max((priority - 1) / 8, 0), 1);
  // Hue: 8 (vermelho quente) -> 210 (azul frio)
  const hue = Math.round(8 + t * 202);
  // Saturação e luminosidade: forte/quente -> mais suave/frio
  const sat = Math.round(85 - t * 35);
  const light = Math.round(45 + t * 18);
  const bg = `hsl(${hue} ${sat}% ${light}%)`;
  const text = t < 0.72 ? "#FFFFFF" : "#344563";
  return {
    backgroundColor: bg,
    color: text,
    border: `1px solid hsl(${hue} ${Math.max(sat - 10, 20)}% ${Math.max(light - 10, 20)}%)`,
  };
}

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
  readOnly = false,
}: {
  card: Card;
  overlay?: boolean;
  sortDisabled?: boolean;
  readOnly?: boolean;
}) {
  const openCard = useUiStore((s) => s.openCard);
  const selectedCardIds = useUiStore((s) => s.selectedCardIds);
  const toggleCardSelection = useUiStore((s) => s.toggleCardSelection);
  const labels = useBoardStore((s) => s.board?.labels ?? []);
  const members = useBoardStore((s) => s.board?.members ?? []);
  const filtersActive = useUiStore((s) => s.labelFilter.length > 0 || s.search !== "");
  const isSelected = !overlay && selectedCardIds.includes(card.id);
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
    disabled: filtersActive || sortDisabled || readOnly,
  });

  const coverValue = card.cover.color ? (COVER_COLORS[card.cover.color] ?? null) : null;
  const fullCover = card.cover.size === "full" && coverValue;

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
        onClick={(e) => {
          if (overlay) return;
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            e.stopPropagation();
            toggleCardSelection(card.id);
            return;
          }
          openCard(card.id);
        }}
        className={cn(
          "group relative cursor-pointer rounded-lg border border-trello-border/60 border-b-2 border-b-black/10 bg-trello-surface shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:shadow-card-hover",
          "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:rounded-t-lg before:bg-white/80",
          isSelected && "border-trello-blue ring-2 ring-trello-blue ring-offset-1",
          overlay && "cursor-grabbing shadow-card-hover -translate-y-1 scale-[1.02]",
          isDragging && "opacity-40",
        )}
        style={fullCover && coverValue ? { ...coverStyle(coverValue), borderBottomColor: "rgba(0,0,0,0.2)" } : undefined}
      >
        {/* Seleção múltipla */}
        {isSelected && (
          <span className="absolute -left-1.5 -top-1.5 z-10 grid h-5 w-5 place-items-center rounded-full bg-trello-blue text-white shadow">
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
        )}

        {/* Atalhos rápidos (canto superior direito) */}
        {!overlay && !readOnly && <CardQuickActions card={card} />}

        {/* Capa (cover) — normal: faixa colorida/gradiente; full: fundo inteiro */}
        {coverValue && !fullCover && (
          <div className="h-8 rounded-t-lg" style={coverStyle(coverValue)} />
        )}
        <div className={cn("px-2.5 pb-3", fullCover ? "pt-2" : coverValue ? "pt-1.5" : "pt-2")}>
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
            {card.critical && <span className="mr-1 inline-block rounded-sm bg-red-100 px-1 py-px align-middle text-[10px] font-bold text-red-700">CRÍTICO</span>}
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
                className="rounded-[3px] px-1.5 py-0.5 text-[11px] font-bold shadow-sm"
                style={priorityBadgeStyle(card.backlogPriority)}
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
