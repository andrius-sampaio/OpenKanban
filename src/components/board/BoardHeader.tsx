import { useEffect, useRef, useState } from "react";
import { Filter, Menu } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { Avatar } from "@/components/ui/avatar";
import { Crown } from "@/components/ui/crown";
import { ViewSwitcher } from "@/components/views/ViewSwitcher";
import { ThemeToggleButton } from "@/components/spaceui/theme-toggle";
import { FilterPopover } from "./FilterPopover";
import { PresenceAvatars } from "./PresenceAvatars";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";

/** Cabeçalho do quadro (testids espelhando board-header do Trello). */
export function BoardHeader() {
  const board = useBoardStore((s) => s.board);
  const updateBoard = useBoardStore((s) => s.updateBoard);
  const setMenuOpen = useUiStore((s) => s.setMenuOpen);
  const labelFilter = useUiStore((s) => s.labelFilter);
  const search = useUiStore((s) => s.search);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(board?.name ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(board?.name ?? "");
  }, [board?.name]);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  if (!board) return null;

  const commitName = () => {
    setEditing(false);
    const trimmed = name.trim();
    if (trimmed && trimmed !== board.name) updateBoard({ name: trimmed });
    else setName(board.name);
  };

  const activeFilters = labelFilter.length + (search ? 1 : 0);

  return (
    <header
      data-testid="board-header"
      className="flex min-h-[56px] items-center justify-between gap-3 bg-black/20 px-3 py-2 backdrop-blur-sm"
    >
      <div className="flex min-w-0 items-center gap-2">
        {editing ? (
          <input
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitName();
              if (e.key === "Escape") {
                setName(board.name);
                setEditing(false);
              }
            }}
            className="w-72 rounded-md border-2 border-white bg-white/90 px-2 py-1 text-lg font-bold text-trello-navy outline-none"
          />
        ) : (
          <h1
            data-testid="board-name-display"
            onClick={() => setEditing(true)}
            title="Clique para renomear"
            className="cursor-pointer truncate rounded-md px-2 py-1 text-lg font-bold text-white hover:bg-white/20"
          >
            {board.name}
          </h1>
        )}
        <ViewSwitcher />
      </div>

      <div className="flex items-center gap-1.5">
        <PresenceAvatars />
        {/* Alternador de tema SpaceUI (claro/escuro) */}
        <ThemeToggleButton title="Alternar tema claro/escuro" />
        <FilterPopover>
          <button
            className={cn(
              "flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm text-white hover:bg-white/20",
              activeFilters > 0 && "bg-white/25",
            )}
            title="Filtrar cards"
          >
            <Filter className="h-4 w-4" />
            {activeFilters > 0 && <span>{activeFilters}</span>}
          </button>
        </FilterPopover>

        {/* Membros: clique abre a lista suspensa; clique de novo recolhe */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center -space-x-1.5 rounded-md px-1 py-1 hover:bg-white/20"
              aria-label="Ver membros do quadro"
              title="Ver membros do quadro"
            >
              {board.members.slice(0, 3).map((m) => (
                <span key={m.id} className="relative rounded-full ring-2 ring-black/20">
                  <Avatar initials={m.initials} color={m.avatarColor} size="sm" />
                  {m.isLeader && (
                    <Crown className="absolute -right-1 -top-1 h-3 w-3 text-amber-400 drop-shadow" />
                  )}
                </span>
              ))}
              {board.members.length > 3 && (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/25 text-[10px] font-bold text-white">
                  +{board.members.length - 3}
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <p className="px-2 py-1.5 text-xs font-semibold text-trello-faint">
              Membros do quadro ({board.members.length})
            </p>
            {board.members.map((m) => (
              <div key={m.id} className="flex items-center gap-2 px-2 py-1.5">
                <span className="relative">
                  <Avatar initials={m.initials} color={m.avatarColor} size="sm" />
                  {m.isLeader && (
                    <Crown className="absolute -right-1 -top-1 h-3 w-3 text-amber-400 drop-shadow" />
                  )}
                </span>
                <span className="flex-1 truncate text-sm text-trello-navy">{m.fullName}</span>
                {m.isLeader && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                    <Crown className="h-3.5 w-3.5" />
                    Líder
                  </span>
                )}
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          onClick={() => setMenuOpen(true)}
          className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm text-white hover:bg-white/20"
          aria-label="Mostrar menu"
        >
          <Menu className="h-4 w-4" />
          Menu
        </button>
      </div>
    </header>
  );
}
