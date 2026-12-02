import { useState } from "react";
import { Zap, Plus } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { RuleCard } from "./RuleCard";
import { RuleEditorDialog } from "./RuleEditorDialog";
import { AutomationLogs } from "./AutomationLogs";
import { Button } from "@/components/ui/button";

/** Painel de automações (simulação do Butler) dentro do menu do board. */
export function AutomationPanel() {
  const board = useBoardStore((s) => s.board);
  const [editorOpen, setEditorOpen] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!board) return null;

  return (
    <section className="border-b border-black/10 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-trello-navy">
        <Zap className="h-4 w-4 text-amber-500" />
        Automações (Butler)
        <span className="ml-auto rounded-sm bg-amber-100 px-1 py-px text-[10px] font-bold text-amber-700">
          PRO
        </span>
      </h3>

      <div className="mb-2 flex flex-col gap-1.5">
        {board.automations.map((rule) => (
          <RuleCard
            key={rule.id}
            rule={rule}
            onEdit={() => {
              setEditingId(rule.id);
              setEditorOpen(true);
            }}
          />
        ))}
        {board.automations.length === 0 && (
          <p className="text-sm text-trello-faint">
            Nenhuma regra. Crie automações como "quando um card for movido para X, faça Y".
          </p>
        )}
      </div>

      <Button
        size="sm"
        variant="secondary"
        className="w-full"
        onClick={() => {
          setEditingId(null);
          setEditorOpen(true);
        }}
      >
        <Plus className="h-3.5 w-3.5" />
        Nova regra
      </Button>

      <button
        onClick={() => setShowLogs((v) => !v)}
        className="mt-2 w-full rounded-md px-2 py-1 text-xs font-medium text-trello-blue hover:bg-trello-blue/10"
      >
        {showLogs ? "Ocultar" : "Ver"} histórico de execuções ({board.automationLogs.length})
      </button>
      {showLogs && <AutomationLogs />}

      <RuleEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        editingRule={editingId ? board.automations.find((r) => r.id === editingId) ?? null : null}
      />
    </section>
  );
}
