import { useEffect, useMemo, useState } from "react";
import { Eye, Link2, MessageSquare, Paperclip, ListChecks, CalendarClock } from "lucide-react";
import { fetchSharedBoard } from "@/lib/api";
import { sortByPos } from "@/lib/position";
import { formatDueShort } from "@/lib/format";
import { LabelPill } from "@/components/ui/badge";
import { LoadingScreen, ErrorScreen } from "@/components/LoadingScreen";
import { cn } from "@/lib/cn";
import type { BoardPayload } from "@/store/board-store";
import type { Card } from "@/types/trello";

export function ShareView({ token }: { token: string }) {
  const [payload, setPayload] = useState<BoardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchSharedBoard(token)
      .then((data) => {
        if (!alive) return;
        if (!data) setError("Link inválido ou desativado.");
        else setPayload(data);
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      alive = false;
    };
  }, [token]);

  if (error) return <ErrorScreen message={error} />;
  if (!payload) return <LoadingScreen message="Carregando quadro compartilhado…" />;

  return <ReadOnlyBoard payload={payload} />;
}

function ReadOnlyBoard({ payload }: { payload: BoardPayload }) {
  const { board, lists, cards } = payload;
  const openLists = useMemo(() => sortByPos(lists.filter((l) => !l.closed)), [lists]);
  const labelById = new Map((board.labels ?? []).map((l) => [l.id, l]));
  const memberById = new Map((board.members ?? []).map((m) => [m.id, m]));
  const bg = board.prefs?.background ?? "#0079BF";
  const isGradient = bg.includes("gradient(");

  return (
    <div
      className="flex min-h-screen flex-col"
      style={
        isGradient ? { backgroundImage: bg, backgroundColor: "#1D2125" } : { backgroundColor: bg }
      }
    >
      <header className="flex flex-wrap items-center gap-3 bg-black/20 px-4 py-3 backdrop-blur-sm">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-white/80" />
            <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Somente leitura
            </span>
          </div>
          <h1 className="mt-1 truncate text-lg font-bold text-white">{board.name}</h1>
          {board.desc && <p className="max-w-2xl text-xs text-white/75">{board.desc}</p>}
        </div>
        <a
          href="/"
          className="flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1.5 text-sm font-medium text-white hover:bg-white/25"
        >
          <Link2 className="h-4 w-4" />
          Abrir no OpenKanban
        </a>
      </header>

      <main className="flex flex-1 items-start gap-3 overflow-x-auto px-3 pb-6 pt-3">
        {openLists.map((list) => {
          const listCards = sortByPos(cards.filter((c) => !c.closed && c.idList === list.id));
          return (
            <section key={list.id} className="w-[280px] shrink-0 rounded-xl bg-trello-list/95 p-2 shadow-list">
              <div className="mb-2 flex items-center gap-2 px-1">
                <h2 className="truncate text-sm font-semibold text-trello-navy">{list.name}</h2>
                <span className="rounded-full bg-black/5 px-1.5 py-0.5 text-[10px] font-medium text-trello-faint">
                  {listCards.length}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {listCards.map((card) => (
                  <ReadOnlyCard key={card.id} card={card} labelById={labelById} memberById={memberById} />
                ))}
                {listCards.length === 0 && (
                  <div className="rounded-md border border-dashed border-black/10 px-2 py-4 text-center text-[11px] text-trello-faint">
                    Sem cards
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </main>

      <footer className="bg-black/20 px-4 py-2 text-center text-[11px] text-white/70 backdrop-blur-sm">
        Compartilhado em modo somente leitura pelo OpenKanban.
      </footer>
    </div>
  );
}

function ReadOnlyCard({
  card,
  labelById,
  memberById,
}: {
  card: Card;
  labelById: Map<string, { name: string; color: string }>;
  memberById: Map<string, { initials: string; avatarColor: string; fullName: string }>;
}) {
  const b = card.badges;
  return (
    <div className="rounded-lg border border-trello-border/60 border-b-2 border-b-black/10 bg-white p-2.5 shadow-card">
      {card.idLabels.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {card.idLabels.map((id) => {
            const label = labelById.get(id);
            if (!label) return null;
            return <LabelPill key={id} name={label.name} color={label.color as never} />;
          })}
        </div>
      )}
      <p className="whitespace-pre-wrap break-words text-sm font-medium leading-5 text-trello-navy">
        {card.critical && (
          <span className="mr-1 inline-block rounded-sm bg-red-100 px-1 py-px align-middle text-[10px] font-bold text-red-700">
            CRÍTICO
          </span>
        )}
        {card.name}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-trello-faint">
        {card.due && (
          <span className={cn("inline-flex items-center gap-0.5 rounded px-1 py-0.5", card.dueComplete ? "bg-green-100 text-green-700" : "bg-[#F0F1F4] text-[#44546F]")}>
            <CalendarClock className="h-3 w-3" />
            {formatDueShort(card.due)}
          </span>
        )}
        {b.comments > 0 && (
          <span className="inline-flex items-center gap-0.5">
            <MessageSquare className="h-3 w-3" /> {b.comments}
          </span>
        )}
        {b.attachments > 0 && (
          <span className="inline-flex items-center gap-0.5">
            <Paperclip className="h-3 w-3" /> {b.attachments}
          </span>
        )}
        {b.checkItems > 0 && (
          <span className="inline-flex items-center gap-0.5">
            <ListChecks className="h-3 w-3" /> {b.checkItemsChecked}/{b.checkItems}
          </span>
        )}
        {card.backlogPriority != null && (
          <span className="rounded bg-black/5 px-1 py-0.5 font-semibold">P{card.backlogPriority}</span>
        )}
        {card.idMembers.length > 0 && (
          <span className="ml-auto flex -space-x-1">
            {card.idMembers.slice(0, 3).map((id) => {
              const m = memberById.get(id);
              if (!m) return null;
              return (
                <span
                  key={id}
                  title={m.fullName}
                  className="grid h-5 w-5 place-items-center rounded-full text-[8px] font-bold text-white ring-2 ring-white"
                  style={{ backgroundColor: m.avatarColor }}
                >
                  {m.initials}
                </span>
              );
            })}
          </span>
        )}
      </div>
    </div>
  );
}
