import { Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { LABEL_COLORS } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

/** Filtros do board (pesquisa + etiquetas). */
export function FilterPopover({ children }: { children: ReactNode }) {
  const labels = useBoardStore((s) => s.board?.labels ?? []);
  const search = useUiStore((s) => s.search);
  const setSearch = useUiStore((s) => s.setSearch);
  const labelFilter = useUiStore((s) => s.labelFilter);
  const toggleLabelFilter = useUiStore((s) => s.toggleLabelFilter);
  const clearFilters = useUiStore((s) => s.clearFilters);

  const active = search !== "" || labelFilter.length > 0;

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="border-b border-black/10 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-trello-faint">
            Filtros
          </p>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-trello-faint" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar cards…"
              className="w-full rounded-md border border-black/10 bg-white py-1.5 pl-8 pr-8 text-sm outline-none focus:ring-2 focus:ring-trello-blue/50"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-trello-faint hover:text-trello-navy"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-trello-faint">
            Etiquetas
          </p>
          <div className="flex flex-col gap-0.5">
            {labels.map((label) => {
              const checked = labelFilter.includes(label.id);
              return (
                <button
                  key={label.id}
                  onClick={() => toggleLabelFilter(label.id)}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-trello-list"
                >
                  <span
                    className={cn(
                      "grid h-4 w-4 place-items-center rounded-[3px] border-2 border-white text-white ring-1 ring-black/20",
                      checked ? "bg-trello-blue" : "bg-white",
                    )}
                  >
                    {checked && <span className="text-[10px] font-bold">✓</span>}
                  </span>
                  <span
                    className="h-3 w-9 rounded-full"
                    style={{ backgroundColor: LABEL_COLORS[label.color] }}
                  />
                  <span className="flex-1">{label.name || "(sem nome)"}</span>
                </button>
              );
            })}
            {labels.length === 0 && (
              <p className="text-sm text-trello-faint">Nenhuma etiqueta no quadro.</p>
            )}
          </div>
        </div>
        {active && (
          <div className="border-t border-black/10 p-2">
            <button
              onClick={clearFilters}
              className="w-full rounded-md px-2 py-1.5 text-sm font-medium text-trello-blue hover:bg-trello-blue/10"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
