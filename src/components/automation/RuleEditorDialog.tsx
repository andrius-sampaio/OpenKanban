import { useState } from "react";
import { Plus, Trash2, Zap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";
import type { AutomationAction, AutomationRule, AutomationTrigger } from "@/types/trello";

type TriggerType = AutomationTrigger["type"];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRule: AutomationRule | null;
}

/**
 * Editor de regras estilo Butler:
 * `quando <gatilho>, então <ação 1>, <ação 2>, …`
 */
export function RuleEditorDialog({ open, onOpenChange, editingRule }: Props) {
  const board = useBoardStore((s) => s.board);
  const lists = useBoardStore((s) => s.lists);
  const addRule = useBoardStore((s) => s.addRule);
  const updateRule = useBoardStore((s) => s.updateRule);

  const [name, setName] = useState(editingRule?.name ?? "");
  const [triggerType, setTriggerType] = useState<TriggerType>(
    editingRule?.trigger.type ?? "cardMovedToList",
  );
  const [triggerList, setTriggerList] = useState<string>(
    editingRule?.trigger.idList ?? "any",
  );
  const [actions, setActions] = useState<AutomationAction[]>(editingRule?.actions ?? []);

  if (!board) return null;

  const save = () => {
    const ruleName = name.trim() || "Nova automação";
    const trigger: AutomationTrigger = {
      type: triggerType,
      idList: triggerList,
    } as AutomationTrigger;
    if (editingRule) {
      updateRule(editingRule.id, { name: ruleName, trigger, actions });
      toast.success("Regra atualizada");
    } else {
      addRule({ name: ruleName, enabled: true, trigger, actions });
      toast.success("Regra criada");
    }
    onOpenChange(false);
  };

  const addAction = () => {
    setActions((prev) => [...prev, { type: "markDueComplete" }]);
  };

  const updateAction = (index: number, action: AutomationAction) => {
    setActions((prev) => prev.map((a, i) => (i === index ? action : a)));
  };

  const removeAction = (index: number) => {
    setActions((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-2xl">
        <DialogHeader className="px-5 pt-5">
          <DialogTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            {editingRule ? "Editar automação" : "Nova automação"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto px-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-trello-muted">
              Nome da regra
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Ao concluir, marcar prazo"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-trello-muted">Gatilho</label>
            <div className="flex gap-1.5">
              <Select
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value as TriggerType)}
                className="w-56"
              >
                <option value="cardMovedToList">Card movido para a lista</option>
                <option value="cardAddedToList">Card adicionado à lista</option>
                <option value="cardDueComplete">Card marcado como concluído</option>
              </Select>
              <Select value={triggerList} onChange={(e) => setTriggerList(e.target.value)} className="flex-1">
                <option value="any">Qualquer lista</option>
                {lists
                  .filter((l) => !l.closed)
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-trello-muted">
              Ações ({actions.length})
            </label>
            <div className="flex flex-col gap-2">
              {actions.map((action, index) => (
                <ActionRow
                  key={index}
                  action={action}
                  index={index}
                  onChange={updateAction}
                  onRemove={removeAction}
                />
              ))}
              {actions.length === 0 && (
                <p className="rounded-md border border-dashed border-black/15 p-3 text-center text-xs text-trello-faint">
                  Nenhuma ação ainda — adicione ao menos uma.
                </p>
              )}
              <Button size="sm" variant="outline" onClick={addAction}>
                <Plus className="h-3.5 w-3.5" />
                Adicionar ação
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="px-5 pb-5">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={save} disabled={actions.length === 0}>
            Salvar regra
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Linha de ação
// ---------------------------------------------------------------------------

function ActionRow({
  action,
  index,
  onChange,
  onRemove,
}: {
  action: AutomationAction;
  index: number;
  onChange: (index: number, action: AutomationAction) => void;
  onRemove: (index: number) => void;
}) {
  const board = useBoardStore((s) => s.board);
  const lists = useBoardStore((s) => s.lists);

  const setType = (type: AutomationAction["type"]) => {
    let next: AutomationAction;
    switch (type) {
      case "setDueDate":
        next = { type, mode: "now" };
        break;
      case "markDueComplete":
        next = { type };
        break;
      case "addLabel":
        next = { type, idLabel: board?.labels[0]?.id ?? "" };
        break;
      case "removeLabel":
        next = { type, idLabel: board?.labels[0]?.id ?? "" };
        break;
      case "moveCard":
        next = { type, idList: lists.find((l) => !l.closed)?.id ?? "" };
        break;
      case "addChecklist":
        next = { type, name: "Checklist" };
        break;
      case "addComment":
        next = { type, text: "Automação executada ✅" };
        break;
    }
    onChange(index, next);
  };

  return (
    <div className="flex items-start gap-1.5 rounded-lg border border-black/10 bg-white p-2">
      <span className="mt-2 w-4 text-center text-xs font-bold text-trello-faint">{index + 1}.</span>
      <div className="flex flex-1 flex-col gap-1.5">
        <Select value={action.type} onChange={(e) => setType(e.target.value as AutomationAction["type"])}>
          <option value="setDueDate">Definir prazo</option>
          <option value="markDueComplete">Marcar como concluído</option>
          <option value="addLabel">Adicionar etiqueta</option>
          <option value="removeLabel">Remover etiqueta</option>
          <option value="moveCard">Mover card</option>
          <option value="addChecklist">Criar checklist</option>
          <option value="addComment">Adicionar comentário</option>
        </Select>

        {action.type === "setDueDate" && (
          <div className="flex gap-1.5">
            <Select
              value={action.mode}
              onChange={(e) => onChange(index, { ...action, mode: e.target.value as "now" | "inDays" })}
              className="flex-1"
            >
              <option value="now">Hoje</option>
              <option value="inDays">Em N dias</option>
            </Select>
            {action.mode === "inDays" && (
              <Input
                type="number"
                min={1}
                value={action.days ?? 1}
                onChange={(e) => onChange(index, { ...action, days: Number(e.target.value) || 1 })}
                className="w-20"
              />
            )}
          </div>
        )}

        {(action.type === "addLabel" || action.type === "removeLabel") && (
          <Select
            value={action.idLabel}
            onChange={(e) => onChange(index, { ...action, idLabel: e.target.value })}
          >
            {board?.labels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name || "(sem nome)"}
              </option>
            ))}
          </Select>
        )}

        {action.type === "moveCard" && (
          <Select
            value={action.idList}
            onChange={(e) => onChange(index, { ...action, idList: e.target.value })}
          >
            {lists
              .filter((l) => !l.closed)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
          </Select>
        )}

        {action.type === "addChecklist" && (
          <Input
            value={action.name}
            onChange={(e) => onChange(index, { ...action, name: e.target.value })}
            placeholder="Nome do checklist"
          />
        )}

        {action.type === "addComment" && (
          <Input
            value={action.text}
            onChange={(e) => onChange(index, { ...action, text: e.target.value })}
            placeholder="Texto do comentário"
          />
        )}
      </div>
      <button
        onClick={() => onRemove(index)}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-trello-faint hover:bg-red-50 hover:text-red-600"
        aria-label="Remover ação"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
