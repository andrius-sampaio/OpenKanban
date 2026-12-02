import { X, Check, Image, Archive, RotateCcw, Trash2, UserPlus, Upload, GripVertical, Download, Share2, Copy, Globe, Lock, Pencil, Eye, CalendarDays } from "lucide-react";
import { useEffect, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useBoardStore } from "@/store/board-store";
import { useUiStore, toast } from "@/store/ui-store";
import { downloadBoard, getShareInfo, enableShare, disableShare, getBoardMembers, createInvite, removeBoardMember, updateBoardMemberRole, type BoardMemberRow, type BoardRole } from "@/lib/api";
import { isCloudEnabled, supabase } from "@/lib/supabase";
import { useCloudSession } from "@/components/CloudAuthGate";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { AutomationPanel } from "@/components/automation/AutomationPanel";
import { Avatar } from "@/components/ui/avatar";
import { Crown } from "@/components/ui/crown";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { maskEmail } from "@/lib/format";
import type { Member } from "@/types/trello";

const BOARD_BACKGROUNDS = [
  { label: "Azul", color: "#0079BF" },
  { label: "Laranja", color: "#D29034" },
  { label: "Verde", color: "#519839" },
  { label: "Vermelho", color: "#B04632" },
  { label: "Roxo", color: "#89609E" },
  { label: "Rosa", color: "#CD5A91" },
  { label: "Cinza", color: "#838C91" },
  { label: "Escuro", color: "#1D2125" },
];

const BOARD_GRADIENTS = [
  { label: "Oceano", value: "linear-gradient(135deg, #0079BF 0%, #00AECC 100%)" },
  { label: "Pôr do sol", value: "linear-gradient(135deg, #FF9F1A 0%, #EB5A46 100%)" },
  { label: "Floresta", value: "linear-gradient(135deg, #519839 0%, #00C2E0 100%)" },
  { label: "Uva", value: "linear-gradient(135deg, #89609E 0%, #CD5A91 100%)" },
  { label: "Noite", value: "linear-gradient(135deg, #1D2125 0%, #344563 100%)" },
  { label: "Aurora", value: "linear-gradient(135deg, #00C2E0 0%, #51E898 100%)" },
  { label: "Fogo", value: "linear-gradient(135deg, #B04632 0%, #D29034 100%)" },
  { label: "Aço", value: "linear-gradient(135deg, #355263 0%, #838C91 100%)" },
];

/** Menu lateral direito do board (estilo Trello: menu com scroll). */
export function BoardMenu() {
  const board = useBoardStore((s) => s.board);
  const updateBoard = useBoardStore((s) => s.updateBoard);
  const menuOpen = useUiStore((s) => s.menuOpen);
  const setMenuOpen = useUiStore((s) => s.setMenuOpen);

  return (
    <>
      {menuOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} aria-hidden />
      )}
      <aside
        className={cn(
          "fixed right-0 top-0 z-50 flex h-full w-[340px] flex-col bg-trello-list shadow-2xl transition-transform duration-200",
          menuOpen ? "translate-x-0" : "translate-x-full",
        )}
        aria-hidden={!menuOpen}
      >
        <header className="flex items-center justify-between border-b border-black/10 px-4 py-3">
          <h2 className="text-sm font-semibold text-trello-navy">Menu</h2>
          <button
            onClick={() => setMenuOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-full text-trello-navy hover:bg-black/10"
            aria-label="Fechar menu"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {/* Sobre este quadro */}
          {board && (
            <section className="border-b border-black/10 p-3">
              <h3 className="mb-2 text-sm font-semibold text-trello-navy">Sobre este quadro</h3>
              <p className="text-xs text-trello-faint">{board.desc}</p>
              <div className="mt-2 flex items-center gap-1.5">
                <div className="flex items-center -space-x-1.5">
                  {board.members.map((m) => (
                    <span key={m.id} className="rounded-full ring-2 ring-trello-list">
                      <Avatar initials={m.initials} color={m.avatarColor} size="sm" title={m.fullName} />
                    </span>
                  ))}
                </div>
                <span className="text-xs text-trello-faint">
                  {board.members.length} membros · privado
                </span>
              </div>
            </section>
          )}

          {/* Quadros / backup */}
          <BoardsSection />

          <ShareSection />

          <PwaSection />

          {/* Membros do quadro (adicionar/remover) */}
          <MembersSection />

          {/* Fundo */}
          {board && (
            <section className="border-b border-black/10 p-3">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-trello-navy">
                <Image className="h-4 w-4 text-trello-faint" />
                Fundo do quadro
              </h3>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-trello-faint">Cores</p>
              <div className="grid grid-cols-4 gap-1.5">
                {BOARD_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.color}
                    onClick={() => updateBoard({ prefs: { ...board.prefs, background: bg.color, backgroundImage: null } })}
                    title={bg.label}
                    className="group relative h-10 rounded-lg transition-transform hover:scale-105"
                    style={{ backgroundColor: bg.color }}
                  >
                    {board.prefs.background === bg.color && !board.prefs.backgroundImage && (
                      <span className="absolute inset-0 grid place-items-center">
                        <Check className="h-4 w-4 text-white drop-shadow" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <p className="mb-1.5 mt-3 text-[11px] font-medium uppercase tracking-wide text-trello-faint">Gradientes</p>
              <div className="grid grid-cols-4 gap-1.5">
                {BOARD_GRADIENTS.map((bg) => (
                  <button
                    key={bg.label}
                    onClick={() => updateBoard({ prefs: { ...board.prefs, background: bg.value, backgroundImage: null } })}
                    title={bg.label}
                    className="group relative h-10 rounded-lg transition-transform hover:scale-105"
                    style={{ backgroundImage: bg.value }}
                  >
                    {board.prefs.background === bg.value && !board.prefs.backgroundImage && (
                      <span className="absolute inset-0 grid place-items-center">
                        <Check className="h-4 w-4 text-white drop-shadow" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <label className="flex flex-1 cursor-pointer items-center gap-1.5 rounded-md bg-black/5 px-2 py-1.5 text-xs font-medium text-trello-navy hover:bg-black/10">
                  <Upload className="h-3.5 w-3.5" />
                  Enviar imagem de fundo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        updateBoard({
                          prefs: { ...board.prefs, backgroundImage: reader.result as string },
                        });
                        toast.success("Imagem de fundo aplicada");
                      };
                      reader.readAsDataURL(file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {board.prefs.backgroundImage && (
                  <button
                    onClick={() => updateBoard({ prefs: { ...board.prefs, backgroundImage: null } })}
                    className="shrink-0 rounded-md px-2 py-1.5 text-xs text-trello-faint hover:bg-black/10"
                    title="Remover imagem de fundo"
                  >
                    Remover
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Cards arquivados */}
          <ArchivedCardsSection />

          {/* Automações */}
          <AutomationPanel />
        </div>
      </aside>
    </>
  );
}

/** Membros do quadro: listar, remover, renomear, reordenar e promover a líder (máx. 3). */
function MembersSection() {
  const board = useBoardStore((s) => s.board);
  const addMember = useBoardStore((s) => s.addMember);
  const removeMember = useBoardStore((s) => s.removeMember);
  const renameMember = useBoardStore((s) => s.renameMember);
  const updateMember = useBoardStore((s) => s.updateMember);
  const toggleMemberLeader = useBoardStore((s) => s.toggleMemberLeader);
  const moveMember = useBoardStore((s) => s.moveMember);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [emailId, setEmailId] = useState<string | null>(null);
  const [calId, setCalId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [calDraft, setCalDraft] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  if (!board) return null;

  const leaders = board.members.filter((m) => m.isLeader).length;

  const submit = () => {
    if (!name.trim()) return;
    addMember(name);
    toast.success(`Membro "${name.trim()}" adicionado`);
    setName("");
  };

  const commitRename = (id: string) => {
    const trimmed = draft.trim();
    if (trimmed) renameMember(id, trimmed);
    setEditingId(null);
  };

  const promote = (m: Member) => {
    if (!m.isLeader && leaders >= 3) {
      toast.error("Máximo de 3 líderes por quadro.");
      return;
    }
    toggleMemberLeader(m.id);
  };

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const to = board.members.findIndex((m) => m.id === over.id);
    if (to === -1) return;
    moveMember(String(active.id), to);
  };

  return (
    <section className="border-b border-black/10 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-trello-navy">
        <UserPlus className="h-4 w-4 text-trello-faint" />
        Membros do quadro
        <span className="text-[11px] font-normal text-trello-faint">
          ({leaders}/3 líderes)
        </span>
      </h3>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={board.members.map((m) => m.id)} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col gap-1">
            {board.members.map((m) => (
              <SortableMemberRow
                key={m.id}
                member={m}
                editing={editingId === m.id}
                draft={draft}
                onDraftChange={setDraft}
                onStartEdit={() => {
                  setEditingId(m.id);
                  setDraft(m.fullName);
                }}
                onCommit={() => commitRename(m.id)}
                onCancel={() => setEditingId(null)}
                editingEmail={emailId === m.id}
                emailDraft={emailDraft}
                onEmailDraftChange={setEmailDraft}
                onStartEmailEdit={() => {
                  setEmailId(m.id);
                  setEmailDraft(m.email ?? "");
                }}
                onCommitEmail={() => {
                  const v = emailDraft.trim();
                  updateMember(m.id, { email: v || undefined });
                  setEmailId(null);
                }}
                editingCalendar={calId === m.id}
                calDraft={calDraft}
                onCalDraftChange={setCalDraft}
                onStartCalendarEdit={() => {
                  setCalId(m.id);
                  setCalDraft(m.calendarUrl ?? "");
                }}
                onCommitCalendar={() => {
                  const v = calDraft.trim();
                  updateMember(m.id, { calendarUrl: v || undefined });
                  setCalId(null);
                }}
                onPromote={() => promote(m)}
                onRemove={() => {
                  removeMember(m.id);
                  toast.info(`Membro "${m.fullName}" removido`);
                }}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <div className="mt-2 flex gap-1.5">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Nome do novo membro…"
          className="h-8 min-w-0 flex-1 text-sm"
        />
        <Button size="sm" onClick={submit} disabled={!name.trim()}>
          Adicionar
        </Button>
      </div>
    </section>
  );
}

/** Linha de membro arrastável, renomeável e com coroa de líder (uma única coroa). */
function SortableMemberRow({
  member,
  editing,
  draft,
  onDraftChange,
  onStartEdit,
  onCommit,
  onCancel,
  editingEmail,
  emailDraft,
  onEmailDraftChange,
  onStartEmailEdit,
  onCommitEmail,
  editingCalendar,
  calDraft,
  onCalDraftChange,
  onStartCalendarEdit,
  onCommitCalendar,
  onPromote,
  onRemove,
}: {
  member: Member;
  editing: boolean;
  draft: string;
  onDraftChange: (v: string) => void;
  onStartEdit: () => void;
  onCommit: () => void;
  onCancel: () => void;
  editingEmail: boolean;
  emailDraft: string;
  onEmailDraftChange: (v: string) => void;
  onStartEmailEdit: () => void;
  onCommitEmail: () => void;
  editingCalendar: boolean;
  calDraft: string;
  onCalDraftChange: (v: string) => void;
  onStartCalendarEdit: () => void;
  onCommitCalendar: () => void;
  onPromote: () => void;
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: member.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-black/5",
        isDragging && "opacity-60",
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className="grid h-5 w-5 shrink-0 cursor-grab touch-none place-items-center rounded text-trello-faint hover:bg-black/10"
        aria-label={`Reordenar ${member.fullName}`}
        title="Arraste para reordenar"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <Avatar initials={member.initials} color={member.avatarColor} size="sm" />
      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onBlur={onCommit}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") onCancel();
            }}
            className="h-6 w-full rounded border border-trello-blue px-1.5 text-sm outline-none"
          />
        ) : (
          <span
            onClick={onStartEdit}
            className="block cursor-pointer truncate text-sm text-trello-navy"
            title="Clique para renomear"
          >
            {member.fullName}
          </span>
        )}
        {editingEmail ? (
          <input
            autoFocus
            type="email"
            value={emailDraft}
            onChange={(e) => onEmailDraftChange(e.target.value)}
            onBlur={onCommitEmail}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") onCommitEmail();
            }}
            placeholder="e-mail (Google Agenda)…"
            className="mt-0.5 h-6 w-full rounded border border-trello-blue px-1.5 text-xs outline-none"
          />
        ) : (
          <button
            onClick={onStartEmailEdit}
            className="block max-w-full cursor-pointer truncate text-left text-xs text-trello-faint hover:text-trello-blue"
            title={
              member.email
                ? "E-mail salvo apenas localmente — exibido mascarado por privacidade"
                : "Adicionar/editar e-mail"
            }
          >
            {member.email ? maskEmail(member.email) : "adicionar e-mail…"}
          </button>
        )}
        {/* Google Agenda por membro (link público iCal) */}
        {editingCalendar ? (
          <input
            autoFocus
            type="url"
            value={calDraft}
            onChange={(e) => onCalDraftChange(e.target.value)}
            onBlur={onCommitCalendar}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") onCommitCalendar();
            }}
            placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
            className="mt-0.5 h-6 w-full rounded border border-trello-blue px-1.5 text-xs outline-none"
          />
        ) : (
          <button
            onClick={onStartCalendarEdit}
            className="mt-0.5 flex max-w-full cursor-pointer items-center gap-1 truncate text-left text-xs hover:text-trello-blue"
            title={
              member.calendarUrl
                ? `Google Agenda vinculada (link iCal secreto, só local): ${member.calendarUrl.slice(0, 48)}…`
                : "Vincular Google Agenda (link público iCal/iCalendar .ics)"
            }
          >
            <CalendarDays className={cn("h-3 w-3 shrink-0", member.calendarUrl ? "text-trello-blue" : "text-trello-faint")} />
            <span className={cn("truncate", member.calendarUrl ? "text-trello-blue" : "text-trello-faint")}>
              {member.calendarUrl ? "Google Agenda vinculada ✓" : "vincular Google Agenda…"}
            </span>
          </button>
        )}
      </div>
      <button
        onClick={onPromote}
        className={cn(
          "grid h-6 w-6 shrink-0 place-items-center rounded transition-opacity",
          member.isLeader
            ? "text-amber-500"
            : "text-trello-faint opacity-0 hover:bg-black/10 hover:text-amber-500 group-hover:opacity-100",
        )}
        aria-label={member.isLeader ? `Remover líder de ${member.fullName}` : `Promover ${member.fullName} a líder`}
        title={member.isLeader ? "Remover líder" : "Promover a líder"}
      >
        <Crown className="h-4 w-4" />
      </button>
      <button
        onClick={onRemove}
        className="grid h-6 w-6 shrink-0 place-items-center rounded text-trello-faint opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
        aria-label={`Remover ${member.fullName}`}
        title="Remover membro"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}

/** Cards arquivados: lista com reativar/excluir definitivamente (auto-exclusão em 30 dias). */
function ArchivedCardsSection() {
  const cards = useBoardStore((s) => s.cards);
  const lists = useBoardStore((s) => s.lists);
  const restoreCard = useBoardStore((s) => s.restoreCard);
  const deleteCardPermanently = useBoardStore((s) => s.deleteCardPermanently);

  const archived = cards
    .filter((c) => c.closed)
    .sort((a, b) => (b.archivedAt ?? "").localeCompare(a.archivedAt ?? ""));

  return (
    <section className="border-b border-black/10 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-trello-navy">
        <Archive className="h-4 w-4 text-trello-faint" />
        Cards arquivados
        {archived.length > 0 && (
          <span className="rounded-full bg-black/10 px-1.5 text-[11px] font-bold text-trello-muted">
            {archived.length}
          </span>
        )}
      </h3>
      {archived.length === 0 ? (
        <p className="text-xs text-trello-faint">
          Nenhum card arquivado. Cards arquivados são excluídos automaticamente após 30 dias.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {archived.map((card) => {
            const listName = lists.find((l) => l.id === card.idList)?.name ?? "—";
            return (
              <li
                key={card.id}
                className="group flex items-start gap-2 rounded-lg bg-white p-2 shadow-card"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-trello-navy">{card.name}</p>
                  <p className="text-xs text-trello-faint">
                    em {listName}
                    {card.archivedAt &&
                      ` · excluído automaticamente em ${new Date(
                        new Date(card.archivedAt).getTime() + 30 * 24 * 60 * 60 * 1000,
                      ).toLocaleDateString("pt-BR")}`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <button
                    onClick={() => {
                      restoreCard(card.id);
                      toast.success(`Card "${card.name}" reativado`);
                    }}
                    className="grid h-7 w-7 place-items-center rounded-md text-trello-muted hover:bg-trello-blue/10 hover:text-trello-blue"
                    title="Reativar card"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      deleteCardPermanently(card.id);
                      toast.info(`Card "${card.name}" excluído definitivamente`);
                    }}
                    className="grid h-7 w-7 place-items-center rounded-md text-trello-muted hover:bg-red-50 hover:text-red-600"
                    title="Excluir definitivamente"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function BoardsSection() {
  const board = useBoardStore((s) => s.board);
  const lists = useBoardStore((s) => s.lists);
  const cards = useBoardStore((s) => s.cards);
  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const switchBoard = useBoardStore((s) => s.switchBoard);
  const createNewBoard = useBoardStore((s) => s.createNewBoard);
  const deleteActiveBoard = useBoardStore((s) => s.deleteActiveBoard);
  const importBoardFromPayload = useBoardStore((s) => s.importBoardFromPayload);
  const backupNow = useBoardStore((s) => s.backupNow);
  const lastBackupAt = useBoardStore((s) => s.lastBackupAt);
  const session = useCloudSession();
  const [name, setName] = useState("");
  const [template, setTemplate] = useState("blank");

  const onExport = async () => {
    if (!board) return;
    await downloadBoard({ board, lists, cards, schemaVersion: 2 });
    toast.success("Quadro exportado");
  };

  const onImport = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    const payload = JSON.parse(text);
    await importBoardFromPayload(payload);
    toast.success("Quadro importado");
  };

  const onBackup = async () => {
    await backupNow();
    toast.success(isCloudEnabled ? "Backup salvo na nuvem" : "Backup criado em server/data/backups");
  };

  return (
    <section className="border-b border-black/10 p-3">
      <h3 className="mb-2 text-sm font-semibold text-trello-navy">Quadros</h3>
      {isCloudEnabled && session && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-trello-blue/10 px-2 py-1.5">
          <span className="min-w-0 truncate text-[11px] text-trello-navy">{session.user.email}</span>
          <button
            onClick={() => void supabase?.auth.signOut()}
            className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-trello-blue hover:bg-trello-blue/10"
          >
            Sair
          </button>
        </div>
      )}
      <div className="mb-2 flex flex-col gap-1">
        {boards.map((b) => (
          <button key={b.id} onClick={() => void switchBoard(b.id)} className={cn("flex items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-black/5", (activeBoardId ?? board?.id) === b.id && "bg-trello-blue/10 text-trello-blue font-medium")}> 
            <span className="truncate">{b.name}</span>
            {(activeBoardId ?? board?.id) === b.id && <Check className="h-4 w-4" />}
          </button>
        ))}
      </div>
      <div className="mb-2 flex gap-1.5">
        <Input value={name} onChange={(e)=>setName(e.target.value)} placeholder="Nome do novo quadro..." className="h-8 min-w-0 flex-1 text-sm" />
      </div>
      <div className="mb-2 flex gap-1.5">
        <select value={template} onChange={(e)=>setTemplate(e.target.value)} className="h-8 flex-1 rounded-md border border-black/10 bg-white px-2 text-xs">
          <option value="blank">Em branco</option>
          <option value="personal">Pessoal (seed)</option>
          <option value="study">Estudos</option>
          <option value="freelance">Freelance</option>
        </select>
        <Button size="sm" onClick={async ()=>{ if(!name.trim()) return; await createNewBoard(name.trim(), template); setName(""); toast.success("Quadro criado"); }} disabled={!name.trim()}>Criar</Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => void onExport()} className="rounded-md bg-black/5 px-2 py-1.5 text-xs font-medium text-trello-navy hover:bg-black/10">Exportar JSON</button>
        <label className="cursor-pointer rounded-md bg-black/5 px-2 py-1.5 text-xs font-medium text-trello-navy hover:bg-black/10">
          Importar
          <input type="file" accept="application/json" className="hidden" onChange={(e)=>{ const f=e.target.files?.[0]; void onImport(f); e.target.value=""; }} />
        </label>
        <button onClick={() => void onBackup()} className="rounded-md bg-black/5 px-2 py-1.5 text-xs font-medium text-trello-navy hover:bg-black/10">Backup agora</button>
        {boards.length > 1 && (!board?.role || board.role === "owner") && <button onClick={async ()=>{ if(confirm("Excluir o quadro ativo?")) { await deleteActiveBoard(); toast.info("Quadro excluído"); } }} className="rounded-md bg-red-50 px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100">Excluir quadro</button>}
      </div>
      {lastBackupAt && <p className="mt-2 text-[11px] text-trello-faint">Último backup: {new Date(lastBackupAt).toLocaleString()}</p>}
    </section>
  );
}

function PwaSection() {
  const { canInstall, installed, install } = usePwaInstall();

  return (
    <section className="border-b border-black/10 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-trello-navy">
        <Download className="h-4 w-4 text-trello-faint" />
        Aplicativo
      </h3>
      {installed ? (
        <p className="rounded-md bg-green-50 px-2 py-1.5 text-xs text-green-800">App instalado ✓</p>
      ) : canInstall ? (
        <button
          onClick={() => void install()}
          className="w-full rounded-md bg-trello-blue px-2 py-1.5 text-xs font-semibold text-white hover:bg-trello-blueHover"
        >
          Instalar aplicativo
        </button>
      ) : (
        <p className="rounded-md bg-black/5 px-2 py-1.5 text-[11px] text-trello-faint">
          No navegador (Chrome/Edge), use o menu → <strong>Instalar OpenKanban</strong>. No celular, “Adicionar à tela inicial”.
        </p>
      )}
    </section>
  );
}

function ShareSection() {
  const board = useBoardStore((s) => s.board);
  const session = useCloudSession();
  const [info, setInfo] = useState<{ enabled: boolean; token: string | null } | null>(null);
  const [members, setMembers] = useState<BoardMemberRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inviteLink, setInviteLink] = useState("");
  const [inviteRole, setInviteRole] = useState<BoardRole | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const isOwner = Boolean(
    board && (board.role === "owner" || (board.ownerId && session?.user.id === board.ownerId)),
  );

  useEffect(() => {
    if (!board || !isCloudEnabled) return;
    let alive = true;
    getShareInfo(board.id)
      .then((data) => { if (alive) setInfo(data); })
      .catch(() => { if (alive) setInfo({ enabled: false, token: null }); });
    getBoardMembers(board.id)
      .then((data) => { if (alive) setMembers(data); })
      .catch(() => { if (alive) setMembers([]); });
    return () => { alive = false; };
  }, [board?.id]);

  if (!board) return null;

  const link = info?.token ? `${window.location.origin}/?share=${info.token}` : "";

  const copyText = async (text: string, setFlag: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      setFlag(true);
      toast.success("Link copiado");
      setTimeout(() => setFlag(false), 1500);
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  };

  const enable = async () => {
    setLoading(true);
    try {
      const next = await enableShare(board.id);
      setInfo(next);
      toast.success("Link público criado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao criar link");
    } finally {
      setLoading(false);
    }
  };

  const disable = async () => {
    setLoading(true);
    try {
      await disableShare(board.id);
      setInfo((s) => (s ? { ...s, enabled: false } : s));
      toast.info("Link público desativado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao desativar link");
    } finally {
      setLoading(false);
    }
  };

  const makeInvite = async (role: BoardRole) => {
    setInviteLoading(true);
    try {
      const token = await createInvite(board.id, role);
      const url = `${window.location.origin}/?invite=${token}`;
      setInviteLink(url);
      setInviteRole(role);
      await navigator.clipboard.writeText(url).catch(() => undefined);
      toast.success(`Convite de ${role === "editor" ? "editor" : "visualizador"} criado e copiado`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao criar convite");
    } finally {
      setInviteLoading(false);
    }
  };

  const changeRole = async (userId: string, role: BoardRole) => {
    try {
      await updateBoardMemberRole(board.id, userId, role);
      setMembers((list) => list.map((m) => (m.userId === userId ? { ...m, role } : m)));
      toast.success("Permissão atualizada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao atualizar permissão");
    }
  };

  const removeMember = async (member: BoardMemberRow) => {
    if (!confirm(`Remover ${member.displayName || member.email || "este colaborador"} do quadro?`)) return;
    try {
      await removeBoardMember(board.id, member.userId);
      setMembers((list) => list.filter((m) => m.userId !== member.userId));
      toast.info("Colaborador removido");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao remover colaborador");
    }
  };

  return (
    <section className="border-b border-black/10 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-trello-navy">
        <Share2 className="h-4 w-4 text-trello-faint" />
        Compartilhar
      </h3>

      {!isCloudEnabled ? (
        <p className="rounded-md bg-black/5 px-2 py-1.5 text-[11px] text-trello-faint">
          Colaboração disponível no modo nuvem.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <div>
            <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-trello-faint">
              Colaboradores
            </h4>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 rounded-md bg-black/5 px-2 py-1.5 text-xs">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-trello-blue text-[9px] font-bold text-white">
                  {session?.user.email?.[0]?.toUpperCase() ?? "?"}
                </span>
                <span className="min-w-0 flex-1 truncate text-trello-navy">
                  {isOwner ? "Você (dono)" : "Dono do quadro"}
                </span>
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                  dono
                </span>
              </div>

              {members.map((m) => (
                <div key={m.userId} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-black/5">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-trello-list text-[9px] font-bold text-trello-navy">
                    {(m.displayName || m.email || "?")[0]?.toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-trello-navy">
                    {m.displayName || m.email || m.userId}
                  </span>
                  {isOwner ? (
                    <>
                      <select
                        value={m.role}
                        onChange={(e) => void changeRole(m.userId, e.target.value as BoardRole)}
                        className="h-6 rounded border border-black/10 bg-white px-1 text-[10px] text-trello-navy"
                        aria-label={`Permissão de ${m.displayName || m.email}`}
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Visualizador</option>
                      </select>
                      <button
                        onClick={() => void removeMember(m)}
                        className="rounded p-1 text-trello-faint hover:bg-red-50 hover:text-red-600"
                        title="Remover colaborador"
                        aria-label="Remover colaborador"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="rounded bg-black/5 px-1.5 py-0.5 text-[10px] text-trello-faint">
                      {m.role === "editor" ? "editor" : "visualizador"}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {isOwner && (
            <div className="flex flex-col gap-1.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-wide text-trello-faint">
                Convidar para editar
              </h4>
              <div className="flex gap-1.5">
                <button
                  onClick={() => void makeInvite("editor")}
                  disabled={inviteLoading}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md bg-trello-blue px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-trello-blueHover disabled:opacity-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Editor
                </button>
                <button
                  onClick={() => void makeInvite("viewer")}
                  disabled={inviteLoading}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md bg-black/5 px-2 py-1.5 text-[11px] font-semibold text-trello-navy hover:bg-black/10 disabled:opacity-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Visualizador
                </button>
              </div>
              {inviteLink && (
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={inviteLink}
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-8 min-w-0 flex-1 rounded-md border border-black/10 bg-white px-2 text-[11px] text-trello-navy"
                  />
                  <button
                    onClick={() => void copyText(inviteLink, setCopiedInvite)}
                    className="flex shrink-0 items-center gap-1 rounded-md bg-trello-blue px-2 py-1.5 text-xs font-semibold text-white hover:bg-trello-blueHover"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedInvite ? "Copiado" : "Copiar"}
                  </button>
                </div>
              )}
              {inviteLink && inviteRole && (
                <p className="text-[10px] text-trello-faint">
                  Convite de {inviteRole === "editor" ? "editor" : "visualizador"} — válido por 7 dias.
                </p>
              )}
            </div>
          )}

          <div>
            <h4 className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-trello-faint">
              <Globe className="h-3 w-3" />
              Link público (somente leitura)
            </h4>
            {!isOwner ? (
              <p className="rounded-md bg-black/5 px-2 py-1.5 text-[11px] text-trello-faint">
                Apenas o dono pode gerenciar o link público.
              </p>
            ) : info?.enabled && link ? (
              <div className="flex flex-col gap-2">
                <p className="flex items-center gap-1.5 text-[11px] text-green-700">
                  <Globe className="h-3.5 w-3.5" />
                  Link público ativo
                </p>
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={link}
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-8 min-w-0 flex-1 rounded-md border border-black/10 bg-white px-2 text-[11px] text-trello-navy"
                  />
                  <button
                    onClick={() => void copyText(link, setCopied)}
                    className="flex shrink-0 items-center gap-1 rounded-md bg-trello-blue px-2 py-1.5 text-xs font-semibold text-white hover:bg-trello-blueHover"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <button
                  onClick={() => void disable()}
                  disabled={loading}
                  className="flex items-center gap-1 self-start rounded-md px-1 py-0.5 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Lock className="h-3 w-3" />
                  Desativar link público
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <p className="text-[11px] text-trello-faint">
                  Crie um link para qualquer pessoa visualizar este quadro sem editar.
                </p>
                <button
                  onClick={() => void enable()}
                  disabled={loading}
                  className="flex items-center justify-center gap-1.5 rounded-md bg-trello-blue px-2 py-1.5 text-xs font-semibold text-white hover:bg-trello-blueHover disabled:opacity-50"
                >
                  <Globe className="h-3.5 w-3.5" />
                  {loading ? "Criando…" : "Criar link público"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
