import { useState } from "react";
import { Columns3, CalendarDays, GanttChartSquare, Check, SlidersHorizontal, BarChart3, Sun, GitBranch } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUiStore, type ViewKind } from "@/store/ui-store";

const VIEWS: Array<{
  id: ViewKind;
  label: string;
  icon: typeof Columns3;
  desc: string;
  shortcut: string;
  premium?: boolean;
}> = [
  {
    id: "board",
    label: "Quadro",
    icon: Columns3,
    desc: "Visualização clássica de listas e cards (Kanban).",
    shortcut: "1",
  },
  {
    id: "today",
    label: "Hoje",
    icon: Sun,
    desc: "O que precisa de atenção agora: atrasados, vencendo e em andamento.",
    shortcut: "2",
  },
  {
    id: "flow",
    label: "Fluxo",
    icon: GitBranch,
    desc: "Mapa visual de cards linkados por sequência (projeto/fase).",
    shortcut: "3",
  },
  {
    id: "calendar",
    label: "Calendário",
    icon: CalendarDays,
    desc: "Cards organizados pelos prazos.",
    shortcut: "4",
  },
  {
    id: "timeline",
    label: "Linha do tempo",
    icon: GanttChartSquare,
    desc: "Cronograma por lista usando início e prazo.",
    shortcut: "5",
  },
  {
    id: "productivity",
    label: "Produtividade",
    icon: BarChart3,
    desc: "Dashboard com conclusão, atrasos, WIP e saúde do fluxo.",
    shortcut: "6",
  },
];

/**
 * Alternador de visualizações.
 * Evidência (REA): no Trello as views são rotas SPA do mesmo bundle
 * (`/b/{short}/{slug}/calendar-view/{year}/{month}/{day}`, `timeline`, `table`,
 * `dashboard`) reutilizando os dados do board.
 */
export function ViewSwitcher() {
  const view = useUiStore((s) => s.view);
  const setView = useUiStore((s) => s.setView);
  const [open, setOpen] = useState(false);
  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-white hover:bg-white/20">
          <current.icon className="h-4 w-4" />
          <span className="hidden sm:inline">{current.label}</span>
          <SlidersHorizontal className="h-3.5 w-3.5 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        {VIEWS.map((v) => (
          <DropdownMenuItem
            key={v.id}
            onSelect={() => setView(v.id)}
            className="items-start gap-3 py-2"
          >
            <v.icon className="mt-0.5 h-4 w-4 text-trello-muted" />
            <span className="flex-1">
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                {v.label}
                {v.premium && (
                  <span className="rounded-sm bg-amber-100 px-1 py-px text-[10px] font-bold text-amber-700">
                    PRO
                  </span>
                )}
                <span className="ml-auto rounded bg-black/5 px-1.5 py-px text-[10px] font-normal text-trello-faint">{v.shortcut}</span>
              </span>
              <span className="block text-xs font-normal text-trello-faint">{v.desc}</span>
            </span>
            {view === v.id && <Check className="h-4 w-4 text-trello-blue" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
