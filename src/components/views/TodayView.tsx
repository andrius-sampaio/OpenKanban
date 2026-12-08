import { AlertTriangle, CalendarClock, Clock, Flame } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { formatStalledSince } from "@/lib/format";
import { cn } from "@/lib/cn";

export function TodayView() {
  const cards = useBoardStore((s) => s.cards);
  const lists = useBoardStore((s) => s.lists);
  const openCard = useUiStore((s) => s.openCard);

  const openLists = lists.filter((l) => !l.closed).sort((a,b)=>a.pos-b.pos);
  const listById = new Map(openLists.map((l) => [l.id, l]));
  const doneListId = openLists[openLists.length - 1]?.id;
  const openCards = cards.filter((c) => !c.closed && listById.has(c.idList));

  const now = Date.now();
  const overdue = openCards.filter((c) => c.due && !c.dueComplete && new Date(c.due).getTime() < now && c.idList !== doneListId);
  const dueSoon = openCards.filter((c) => {
    if (!c.due || c.dueComplete || c.idList === doneListId) return false;
    const t = new Date(c.due).getTime() - now;
    return t >= 0 && t <= 48 * 3600 * 1000;
  });
  const inProgress = openCards.filter((c) => c.idList !== doneListId && /andamento|execu|doing|progres/i.test(listById.get(c.idList)?.name ?? ""));
  const critical = openCards.filter((c) => c.critical && c.idList !== doneListId);
  const stalled = openCards
    .filter((c) => c.idList !== doneListId)
    .map((c) => ({ card: c, since: c.listEntries?.[c.idList] ?? c.dateLastActivity }))
    .filter(({ since }) => now - new Date(since).getTime() > 3 * 24 * 3600 * 1000)
    .sort((a,b)=> new Date(a.since).getTime() - new Date(b.since).getTime())
    .slice(0, 8);

  const sections = [
    { title: "Atrasados", icon: AlertTriangle, color: "text-red-600", items: overdue.map((c)=>({card:c, meta: "prazo vencido"})) },
    { title: "Vencem em 48h", icon: CalendarClock, color: "text-amber-600", items: dueSoon.map((c)=>({card:c, meta: "vence em breve"})) },
    { title: "Críticos", icon: Flame, color: "text-orange-600", items: critical.map((c)=>({card:c, meta: "marcado como crítico"})) },
    { title: "Em andamento", icon: Clock, color: "text-blue-600", items: inProgress.map((c)=>({card:c, meta: listById.get(c.idList)?.name ?? ""})) },
    { title: "Parados há +3 dias", icon: Clock, color: "text-slate-600", items: stalled.map(({card, since})=>({card, meta: `parado há ${formatStalledSince(since)}`})) },
  ];

  return (
    <div className="h-full overflow-auto p-4">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 rounded-xl bg-white/90 p-4 shadow-list backdrop-blur">
          <h2 className="text-lg font-bold text-trello-navy">Hoje</h2>
          <p className="text-sm text-trello-muted">Foco de execução: o que precisa de atenção agora.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Atrasados" value={overdue.length} tone="red" />
            <Stat label="Vencem em 48h" value={dueSoon.length} tone="amber" />
            <Stat label="Críticos" value={critical.length} tone="orange" />
            <Stat label="Parados +3d" value={stalled.length} tone="slate" />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sections.map((sec) => (
            <section key={sec.title} className="rounded-xl bg-white/90 p-3 shadow-list">
              <h3 className={cn("mb-2 flex items-center gap-2 text-sm font-semibold", sec.color)}>
                <sec.icon className="h-4 w-4" /> {sec.title}
                <span className="ml-auto text-xs text-trello-faint">{sec.items.length}</span>
              </h3>
              <div className="flex flex-col gap-2">
                {sec.items.length === 0 ? (
                  <p className="rounded-md bg-black/5 px-2 py-3 text-xs text-trello-faint">Nada por aqui.</p>
                ) : sec.items.slice(0,8).map(({card, meta}) => (
                  <button key={card.id} onClick={() => openCard(card.id)} className="rounded-lg border border-black/10 bg-white px-2.5 py-2 text-left shadow-sm hover:bg-trello-list/60">
                    <p className="text-sm font-medium text-trello-navy">{card.name}</p>
                    <p className="mt-0.5 text-[11px] text-trello-faint">{listById.get(card.idList)?.name ?? "—"} · {meta}</p>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: "red"|"amber"|"orange"|"slate" }) {
  const tones = { red: "bg-red-50 text-red-700", amber: "bg-amber-50 text-amber-700", orange: "bg-orange-50 text-orange-700", slate: "bg-slate-100 text-slate-700" } as const;
  return (
    <div className={cn("rounded-lg px-3 py-2", tones[tone])}>
      <div className="text-xl font-bold">{value}</div>
      <div className="text-[11px] font-medium uppercase tracking-wide">{label}</div>
    </div>
  );
}
