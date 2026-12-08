import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GitBranch, AlertTriangle, Link2 } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { cn } from "@/lib/cn";
import type { Card } from "@/types/trello";

type NodePos = { id: string; x: number; y: number; w: number; h: number };

const FLOW_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#22c55e", "#6366f1", "#ef4444"];

export function FlowView() {
  const lists = useBoardStore((s) => s.lists);
  const cards = useBoardStore((s) => s.cards);
  const labels = useBoardStore((s) => s.board?.labels ?? []);
  const openCard = useUiStore((s) => s.openCard);
  const [labelId, setLabelId] = useState<string>("all");
  const [criticalOnly, setCriticalOnly] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [positions, setPositions] = useState<NodePos[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const openLists = useMemo(() => lists.filter((l) => !l.closed).sort((a,b)=>a.pos-b.pos), [lists]);
  const listById = new Map(openLists.map((l) => [l.id, l]));
  const doneListId = openLists[openLists.length - 1]?.id;

  const visibleCards = useMemo(() => {
    return cards.filter((c) => {
      if (c.closed) return false;
      if (!listById.has(c.idList)) return false;
      if (labelId !== "all" && !c.idLabels.includes(labelId)) return false;
      if (criticalOnly && !c.critical) return false;
      return true;
    });
  }, [cards, labelId, criticalOnly, openLists.length]);

  const cardsByList = useMemo(() => {
    const m = new Map<string, Card[]>();
    for (const l of openLists) m.set(l.id, []);
    for (const c of visibleCards) {
      const arr = m.get(c.idList);
      if (arr) arr.push(c);
    }
    for (const arr of m.values()) arr.sort((a,b)=>a.pos-b.pos);
    return m;
  }, [visibleCards, openLists]);

  const visibleIds = useMemo(() => new Set(visibleCards.map((c) => c.id)), [visibleCards]);

  const { edges, flowColorByNode } = useMemo(() => {
    const raw: Array<{ from: string; to: string; critical: boolean; key: string }> = [];
    const seenEdge = new Set<string>();
    for (const c of visibleCards) {
      for (const link of c.links ?? []) {
        if (!visibleIds.has(link.toCardId)) continue;
        const from = link.type === "prev" ? link.toCardId : c.id;
        const to = link.type === "prev" ? c.id : link.toCardId;
        const key = `${from}->${to}`;
        if (seenEdge.has(key)) continue;
        seenEdge.add(key);
        raw.push({ from, to, key, critical: !!c.critical || !!cards.find(x=>x.id===link.toCardId)?.critical });
      }
    }

    // Agrupa por componente conectado para dar uma cor por fluxo.
    const adj = new Map<string, Set<string>>();
    const add = (a: string, b: string) => { if (!adj.has(a)) adj.set(a, new Set()); adj.get(a)!.add(b); };
    for (const e of raw) { add(e.from, e.to); add(e.to, e.from); }
    const colorByNode = new Map<string, string>();
    let colorIdx = 0;
    const seen = new Set<string>();
    for (const node of adj.keys()) {
      if (seen.has(node)) continue;
      const stack = [node];
      const component: string[] = [];
      seen.add(node);
      while (stack.length) {
        const cur = stack.pop()!;
        component.push(cur);
        for (const nb of adj.get(cur) ?? []) {
          if (!seen.has(nb)) { seen.add(nb); stack.push(nb); }
        }
      }
      const color = FLOW_COLORS[colorIdx % FLOW_COLORS.length];
      colorIdx++;
      for (const id of component) colorByNode.set(id, color);
    }

    const out = raw.map((e) => ({ ...e, color: colorByNode.get(e.from) ?? colorByNode.get(e.to) ?? "#64748b" }));
    return { edges: out, flowColorByNode: colorByNode };
  }, [visibleCards, visibleIds, cards]);

  const measure = () => {
    const root = containerRef.current;
    if (!root) return;
    const r = root.getBoundingClientRect();
    const nextSize = { w: root.scrollWidth, h: root.scrollHeight };
    setSize((prev) => (prev.w === nextSize.w && prev.h === nextSize.h ? prev : nextSize));
    const next: NodePos[] = [];
    for (const [id, el] of nodeRefs.current.entries()) {
      if (!el) continue;
      const b = el.getBoundingClientRect();
      next.push({ id, x: b.left - r.left + root.scrollLeft, y: b.top - r.top + root.scrollTop, w: b.width, h: b.height });
    }
    setPositions((prev) => {
      if (prev.length === next.length && prev.every((p, i) => {
        const n = next[i];
        return n && p.id === n.id && p.x === n.x && p.y === n.y && p.w === n.w && p.h === n.h;
      })) return prev;
      return next;
    });
  };

  useLayoutEffect(() => { measure(); }, [visibleCards, labelId, criticalOnly, lists]);
  useEffect(() => {
    const on = () => measure();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, [visibleCards]);

  const posById = new Map(positions.map((p) => [p.id, p]));

  return (
    <div className="h-full overflow-auto p-4">
      <div className="mx-auto min-w-[900px] max-w-[1600px]">
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-black/10 p-3 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-white" />
            <div>
              <h2 className="text-base font-bold text-white">Fluxo de cards</h2>
              <p className="text-xs text-white/80">Visualize sequência (próximo), estado atual e críticos. Filtre por projeto/etiqueta para evitar poluição.</p>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <select value={labelId} onChange={(e)=>setLabelId(e.target.value)} className="rounded-md border border-white/20 bg-white/90 px-2 py-1.5 text-sm text-trello-navy">
              <option value="all">Todos os projetos/etiquetas</option>
              {labels.map((l) => <option key={l.id} value={l.id}>{l.name || l.color}</option>)}
            </select>
            <label className="flex items-center gap-1.5 rounded-md border border-white/20 bg-white/90 px-2 py-1.5 text-sm text-trello-navy">
              <input type="checkbox" checked={criticalOnly} onChange={(e)=>setCriticalOnly(e.target.checked)} />
              Só críticos
            </label>
          </div>
        </div>

        <div ref={containerRef} className="relative rounded-xl bg-transparent p-3">
          <style>{`
            @keyframes flowEnergy {
              to { stroke-dashoffset: -36; }
            }
            @keyframes flowPulse {
              0%, 100% { opacity: 0.55; }
              50% { opacity: 1; }
            }
          `}</style>
          <svg className="pointer-events-none absolute left-0 top-0" width={Math.max(size.w, 1)} height={Math.max(size.h, 1)} style={{zIndex:1}}>
            <defs>
              <filter id="flowGlow" x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {edges.map((e, i) => {
              const a = posById.get(e.from); const b = posById.get(e.to);
              if (!a || !b) return null;
              const x1 = a.x + a.w; const y1 = a.y + a.h/2;
              const x2 = b.x; const y2 = b.y + b.h/2;
              const dx = Math.max(40, (x2-x1) * 0.5);
              const d = `M ${x1} ${y1} C ${x1+dx} ${y1}, ${x2-dx} ${y2}, ${x2} ${y2}`;
              const color = e.color;
              return (
                <g key={e.key ?? i} filter="url(#flowGlow)">
                  {/* sombra 3D */}
                  <path d={d} fill="none" stroke="#0f172a" strokeWidth={e.critical ? 4.5 : 3.8} opacity={0.18} transform="translate(1.5,2)" />
                  {/* brilho externo */}
                  <path d={d} fill="none" stroke={color} strokeWidth={e.critical ? 8 : 6} opacity={0.18} />
                  {/* linha base */}
                  <path d={d} fill="none" stroke={color} strokeWidth={e.critical ? 3 : 2.4} opacity={0.9} />
                  {/* núcleo brilhante */}
                  <path d={d} fill="none" stroke="white" strokeWidth={e.critical ? 1.6 : 1.2} opacity={0.35} />
                  {/* energia passando */}
                  <path
                    d={d}
                    fill="none"
                    stroke="white"
                    strokeWidth={e.critical ? 2.8 : 2.2}
                    strokeLinecap="round"
                    strokeDasharray="10 14"
                    opacity={0.95}
                    style={{ animation: "flowEnergy 0.9s linear infinite" }}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={e.critical ? 3.2 : 2.6}
                    strokeLinecap="round"
                    strokeDasharray="4 20"
                    opacity={0.9}
                    style={{ animation: "flowEnergy 0.9s linear infinite, flowPulse 1.6s ease-in-out infinite" }}
                  />
                </g>
              );
            })}
          </svg>

          <div className="relative z-[2] grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(openLists.length,1)}, minmax(180px, 1fr))` }}>
            {openLists.map((list) => {
              const listCards = cardsByList.get(list.id) ?? [];
              const isDone = list.id === doneListId;
              return (
                <div key={list.id} className="min-w-0 rounded-lg border border-dashed border-black/10 bg-transparent p-2">
                  <div className="mb-2 flex items-center gap-2 px-1">
                    <h3 className="truncate text-sm font-semibold text-white drop-shadow-sm">{list.name}</h3>
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-medium text-white/90">{listCards.length}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {listCards.map((card) => {
                      const links = (card.links ?? []).filter((l) => visibleIds.has(l.toCardId));
                      const hasNext = links.some((l) => l.type === "next") || edges.some((e) => e.from === card.id);
                      const hasPrev = links.some((l) => l.type === "prev") || edges.some((e) => e.to === card.id);
                      const flowColor = flowColorByNode.get(card.id);
                      return (
                        <button
                          key={card.id}
                          ref={(el) => { if (el) nodeRefs.current.set(card.id, el); else nodeRefs.current.delete(card.id); }}
                          onClick={() => openCard(card.id)}
                          className={cn(
                            "rounded-lg border bg-white p-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-card",
                            card.critical ? "border-red-300 ring-1 ring-red-200" : "border-black/10",
                            isDone && "opacity-60",
                          )}
                          style={flowColor ? { boxShadow: `inset 3px 0 0 ${flowColor}` } : undefined}
                        >
                          <div className="flex items-start gap-1.5">
                            {flowColor && <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: flowColor }} />}
                            <span className="min-w-0 flex-1 text-xs font-medium text-trello-navy">{card.name}</span>
                            {card.critical && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />}
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-[10px] text-trello-faint">
                            {hasPrev && <span className="inline-flex items-center gap-0.5"><Link2 className="h-3 w-3" />anterior</span>}
                            {hasNext && <span className="inline-flex items-center gap-0.5"><Link2 className="h-3 w-3" />próximo</span>}
                            {isDone && <span className="ml-auto">feito</span>}
                            {!isDone && /andamento|execu|doing|progres/i.test(list.name) && <span className="ml-auto font-semibold text-blue-600">agora</span>}
                          </div>
                        </button>
                      );
                    })}
                    {listCards.length === 0 && <div className="rounded-md border border-dashed border-black/10 px-2 py-4 text-center text-[11px] text-trello-faint">Sem cards</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <p className="mt-2 text-[11px] text-white/80">Dica: defina o “próximo card” dentro do card (Fluxo) e marque como crítico quando necessário.</p>
      </div>
    </div>
  );
}
