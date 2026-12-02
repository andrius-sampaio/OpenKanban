import { Zap, Pencil, Trash2 } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { Switch } from "@/components/ui/switch";
import { describeTrigger, describeAction } from "@/automation/labels";
import type { AutomationRule } from "@/types/trello";

/** Card de regra no painel de automações. */
export function RuleCard({ rule, onEdit }: { rule: AutomationRule; onEdit: () => void }) {
  const board = useBoardStore((s) => s.board);
  const lists = useBoardStore((s) => s.lists);
  const updateRule = useBoardStore((s) => s.updateRule);
  const deleteRule = useBoardStore((s) => s.deleteRule);

  if (!board) return null;

  return (
    <div className="rounded-lg border border-black/10 bg-white p-2.5 shadow-sm">
      <div className="flex items-start gap-2">
        <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5 text-trello-navy">{rule.name}</p>
          <p className="mt-0.5 text-xs text-trello-muted">{describeTrigger(rule.trigger, lists)}</p>
          <ul className="mt-0.5 flex flex-col gap-0.5">
            {rule.actions.map((action, i) => (
              <li key={i} className="text-xs text-trello-faint">
                → {describeAction(action, board)}
              </li>
            ))}
          </ul>
          {rule.runCount > 0 && (
            <p className="mt-1 text-[11px] text-trello-faint">
              Executada {rule.runCount}×
              {rule.lastRunAt ? ` · última: ${new Date(rule.lastRunAt).toLocaleDateString("pt-BR")}` : ""}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1.5">
          <Switch
            checked={rule.enabled}
            onCheckedChange={(v) => updateRule(rule.id, { enabled: v })}
            aria-label={`Ativar regra ${rule.name}`}
          />
          <button
            onClick={onEdit}
            className="grid h-6 w-6 place-items-center rounded text-trello-faint hover:bg-black/10"
            aria-label="Editar regra"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => deleteRule(rule.id)}
            className="grid h-6 w-6 place-items-center rounded text-trello-faint hover:bg-red-50 hover:text-red-600"
            aria-label="Excluir regra"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
