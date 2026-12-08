import { useMemo } from "react";
import { BarChart3, CheckCircle2, AlarmClock, Tag, User } from "lucide-react";
import { useBoardStore, orderedCards } from "@/store/board-store";
import { sortByPos } from "@/lib/position";
import { Avatar } from "@/components/ui/avatar";
import { LabelPill } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { Card, List } from "@/types/trello";

/** Painel de produtividade do quadro (feature paga no Trello). */
export function ProductivityView() {
  const cards = useBoardStore((s) => s.cards);
  const lists = useBoardStore((s) => s.lists);
  const board = useBoardStore((s) => s.board);

  const openLists = useMemo(() => sortByPos(lists.filter((l) => !l.closed)), [lists]);
  const doneList = openLists[openLists.length - 1];

  const stats = useMemo(() => {
    const open = cards.filter((c) => !c.closed);
    const done = open.filter(
      (c) => c.dueComplete || (doneList ? c.idList === doneList.id : false),
    );
    const late = open.filter(
      (c) => !c.dueComplete && c.due && new Date(c.due) < new Date(),
    );
    const unassigned = open.filter((c) => c.idMembers.length === 0);

    const countByMember = (set: Card[]) => {
      const map = new Map<string, number>();
      for (const c of set) {
        if (c.idMembers.length === 0) {
          map.set("__none__", (map.get("__none__") ?? 0) + 1);
          continue;
        }
        for (const m of c.idMembers) map.set(m, (map.get(m) ?? 0) + 1);
      }
      return [...map.entries()].sort((a, b) => b[1] - a[1]);
    };

    const doneByMember = countByMember(done);
    const lateByMember = countByMember(late);

    const labelUsage = new Map<string, { count: number; byList: Map<string, number> }>();
    for (const c of open) {
      for (const l of c.idLabels) {
        const entry = labelUsage.get(l) ?? { count: 0, byList: new Map<string, number>() };
        entry.count += 1;
        entry.byList.set(c.idList, (entry.byList.get(c.idList) ?? 0) + 1);
        labelUsage.set(l, entry);
      }
    }
    const labelRows = [...labelUsage.entries()].sort((a, b) => b[1].count - a[1].count);

    return { open, done, late, unassigned, doneByMember, lateByMember, labelRows };
  }, [cards, doneList]);

  if (!board) return null;

  const memberName = (id: string) =>
    id === "__none__" ? "Sem membro" : board.members.find((m) => m.id === id)?.fullName ?? "Membro removido";

  const pct = stats.open.length > 0 ? Math.round((stats.done.length / stats.open.length) * 100) : 0;

  return (
    <main className="flex h-full flex-col gap-4 overflow-y-auto px-4 pb-6 pt-4">
      <h2 className="flex items-center gap-2 text-base font-bold text-white drop-shadow">
        <BarChart3 className="h-5 w-5" />
        Produtividade do quadro
      </h2>

      {/* Indicadores gerais */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Cards abertos" value={String(stats.open.length)} />
        <StatCard label="Concluídos" value={`${stats.done.length} (${pct}%)`} accent="green" />
        <StatCard label="Atrasados" value={String(stats.late.length)} accent="red" />
        <StatCard label="Sem membro" value={String(stats.unassigned.length)} />
      </div>

      {/* Saúde do fluxo */}
      <section className="rounded-xl bg-white/95 p-4 shadow-card">
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-trello-navy">
          <AlarmClock className="h-4 w-4 text-amber-600" />
          Saúde do fluxo (WIP / gargalos)
        </h3>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {openLists.map((l) => {
            const listCards = stats.open.filter((c) => c.idList === l.id);
            const stalled = listCards.filter((c) => Date.now() - new Date(c.listEntries?.[l.id] ?? c.dateLastActivity).getTime() > 3 * 24 * 3600 * 1000).length;
            const isDone = doneList?.id === l.id;
            return (
              <div key={l.id} className="rounded-lg border border-black/10 bg-trello-list/40 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-trello-navy">{l.name}</p>
                  <span className="text-xs text-trello-faint">{listCards.length}</span>
                </div>
                <p className={cn("mt-1 text-[11px]", stalled > 0 && !isDone ? "font-semibold text-amber-700" : "text-trello-faint")}>
                  {isDone ? "Coluna de conclusão" : `${stalled} parado(s) há +3 dias`}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Conclusão por membro */}
        <section className="rounded-xl bg-white/95 p-4 shadow-card">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-trello-navy">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            Membros que mais concluíram
          </h3>
          {stats.doneByMember.length === 0 ? (
            <p className="text-sm text-trello-faint">Nenhum card concluído ainda.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {stats.doneByMember.slice(0, 6).map(([memberId, count]) => (
                <li key={memberId} className="flex items-center gap-2">
                  {memberId === "__none__" ? (
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-black/10 text-[10px] font-bold text-trello-muted">
                      —
                    </span>
                  ) : (
                    (() => {
                      const m = board.members.find((x) => x.id === memberId);
                      return m ? (
                        <Avatar initials={m.initials} color={m.avatarColor} size="sm" title={m.fullName} />
                      ) : (
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-black/10 text-[10px] font-bold text-trello-muted">?</span>
                      );
                    })()
                  )}
                  <span className="flex-1 truncate text-sm text-trello-navy">{memberName(memberId)}</span>
                  <span className="text-xs text-trello-faint">{count}</span>
                  <span className="h-1.5 w-24 overflow-hidden rounded-full bg-[#DFE1E6]">
                    <span
                      className="block h-full rounded-full bg-[#519839]"
                      style={{ width: `${Math.min(100, (count / Math.max(stats.doneByMember[0][1], 1)) * 100)}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tarefas paradas por membro */}
        <section className="rounded-xl bg-white/95 p-4 shadow-card">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-trello-navy">
            <AlarmClock className="h-4 w-4 text-red-600" />
            Membros com mais tarefas atrasadas
          </h3>
          {stats.lateByMember.length === 0 ? (
            <p className="text-sm text-trello-faint">Nenhum card atrasado. 🎉</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {stats.lateByMember.slice(0, 6).map(([memberId, count]) => (
                <li key={memberId} className="flex items-center gap-2">
                  <span className="flex-1 truncate text-sm text-trello-navy">{memberName(memberId)}</span>
                  <span className="text-xs text-trello-faint">{count}</span>
                  <span className="h-1.5 w-24 overflow-hidden rounded-full bg-[#DFE1E6]">
                    <span
                      className="block h-full rounded-full bg-[#B04632]"
                      style={{ width: `${Math.min(100, (count / Math.max(stats.lateByMember[0][1], 1)) * 100)}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Cards por lista */}
      <section className="rounded-xl bg-white/95 p-4 shadow-card">
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-trello-navy">
          <User className="h-4 w-4 text-trello-blue" />
          Cards por lista
        </h3>
        <div className="flex flex-col gap-2">
          {openLists.map((list: List) => {
            const count = orderedCards(cards, list.id).length;
            const max = Math.max(...openLists.map((l) => orderedCards(cards, l.id).length), 1);
            return (
              <div key={list.id} className="flex items-center gap-2">
                <span className="w-28 truncate text-xs font-semibold text-trello-muted">{list.name}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#DFE1E6]">
                  <span
                    className="block h-full rounded-full bg-trello-blue"
                    style={{ width: `${(count / max) * 100}%` }}
                  />
                </span>
                <span className="w-6 text-right text-xs text-trello-faint">{count}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Etiquetas: uso e relação com colunas */}
      <section className="rounded-xl bg-white/95 p-4 shadow-card">
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-trello-navy">
          <Tag className="h-4 w-4 text-trello-blue" />
          Etiquetas mais usadas e relação com as colunas
        </h3>
        {stats.labelRows.length === 0 ? (
          <p className="text-sm text-trello-faint">Nenhuma etiqueta em uso.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-trello-faint">
                  <th className="pb-2 pr-3 font-semibold">Etiqueta</th>
                  {openLists.map((l) => (
                    <th key={l.id} className="pb-2 px-2 text-center font-semibold">
                      <span className="block max-w-[110px] truncate">{l.name}</span>
                    </th>
                  ))}
                  <th className="pb-2 pl-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {stats.labelRows.slice(0, 8).map(([labelId, data]) => {
                  const label = board.labels.find((l) => l.id === labelId);
                  if (!label) return null;
                  return (
                    <tr key={labelId} className="border-t border-black/5">
                      <td className="py-1.5 pr-3">
                        <LabelPill name={label.name} color={label.color} />
                      </td>
                      {openLists.map((l) => (
                        <td key={l.id} className="px-2 py-1.5 text-center text-trello-muted">
                          {data.byList.get(l.id) ?? 0}
                        </td>
                      ))}
                      <td className="py-1.5 pl-2 text-right font-bold text-trello-navy">{data.count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: "green" | "red" }) {
  return (
    <div className="rounded-xl bg-white/95 p-3 shadow-card">
      <p className="text-xs font-semibold text-trello-faint">{label}</p>
      <p
        className={
          accent === "green"
            ? "mt-0.5 text-2xl font-bold text-[#519839]"
            : accent === "red"
              ? "mt-0.5 text-2xl font-bold text-[#B04632]"
              : "mt-0.5 text-2xl font-bold text-trello-navy"
        }
      >
        {value}
      </p>
    </div>
  );
}
