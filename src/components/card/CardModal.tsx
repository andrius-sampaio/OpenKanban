import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogCloseButton } from "@/components/ui/dialog";
import { useBoardStore } from "@/store/board-store";
import { useUiStore } from "@/store/ui-store";
import { CardTitle } from "./CardTitle";
import { CardDescription } from "./CardDescription";
import { AttachmentsSection } from "./AttachmentsSection";
import { CardChecklists } from "./ChecklistSection";
import { CommentsSection } from "./CommentsSection";
import { CardSidebar } from "./CardSidebar";
import { MoveCardPopover } from "./MoveCardPopover";
import { LabelPill } from "@/components/ui/badge";

const COVER_COLORS: Record<string, string> = {
  blue: "#0079BF",
  green: "#519839",
  orange: "#D29034",
  purple: "#89609E",
  red: "#B04632",
  yellow: "#D9B51C",
  pink: "#CD5A91",
  lime: "#4BBF6B",
  sky: "#00AECC",
  black: "#344563",
};

/**
 * Modal de detalhes do card ("card back").
 *
 * Evidência (REA/DOM): no Trello o card back é um dialog modal
 * (role=dialog, aria-modal) com header + coluna principal (descrição,
 * checklists, anexos, atividade) e painel lateral de ações — testids
 * card-back-header, description-content-area, card-back-panel,
 * card-back-activity-button.
 */
export function CardModal() {
  const openCardId = useUiStore((s) => s.openCardId);
  const openCard = useUiStore((s) => s.openCard);
  const cards = useBoardStore((s) => s.cards);
  const lists = useBoardStore((s) => s.lists);
  const labels = useBoardStore((s) => s.board?.labels ?? []);
  const readOnly = useBoardStore((s) => s.board?.role === "viewer");

  const card = useMemo(
    () => cards.find((c) => c.id === openCardId) ?? null,
    [cards, openCardId],
  );

  const list = card ? lists.find((l) => l.id === card.idList) : null;
  const cardLabels = card ? labels.filter((l) => card.idLabels.includes(l.id)) : [];

  return (
    <Dialog open={Boolean(card)} onOpenChange={(open) => !open && openCard(null)}>
      <DialogContent className="flex max-h-[95vh] max-w-3xl flex-col gap-0 overflow-hidden rounded-xl bg-trello-list">
        {card && (
          <>
            {/* Capa (faixa) */}
            {card.cover.color && (
              <div
                className="h-24 w-full shrink-0 rounded-t-xl"
                style={{ backgroundColor: COVER_COLORS[card.cover.color] }}
              />
            )}

            <DialogCloseButton onClose={() => openCard(null)} />

            {readOnly && (
              <div className="mx-4 mt-3 rounded-md bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-900">
                Somente leitura — alterações não serão salvas.
              </div>
            )}

            {/* Header do card back */}
            <div data-testid="card-back-header" className="flex shrink-0 flex-col gap-1 px-4 pt-3">
              <CardTitle card={card} />
              <div className="flex items-center gap-1 pl-1 text-sm text-trello-faint">
                <span>
                  na lista{" "}
                  <span className="text-trello-muted underline decoration-dotted underline-offset-2">
                    {list?.name ?? "—"}
                  </span>
                </span>
                <MoveCardPopover card={card}>
                  <button className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-trello-faint hover:bg-black/10">
                    <ArrowRight className="h-3 w-3" />
                    Mover
                  </button>
                </MoveCardPopover>
              </div>
            </div>

            {/* Corpo rolável: coluna principal + painel lateral */}
            <div className="flex min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain px-4 pb-10 pt-1.5">
              <main className="min-w-0 flex-1">
                <div className="mb-3 flex flex-wrap gap-1">
                  {cardLabels.map((label) => (
                    <LabelPill key={label.id} name={label.name} color={label.color} />
                  ))}
                </div>
                <CardDescription card={card} />
                <AttachmentsSection card={card} />
                <CardChecklists card={card} />
                <CommentsSection card={card} />
              </main>

              <aside data-testid="card-back-panel" className="w-[170px] shrink-0">
                <CardSidebar card={card} />
              </aside>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
