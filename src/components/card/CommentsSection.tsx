import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { MessageSquare, Trash2 } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";
import { formatRelative } from "@/lib/format";
import { Avatar } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { Card } from "@/types/trello";

/** Atividade/comentários do card (evidência: card-back-activity-button). */
export function CommentsSection({ card }: { card: Card }) {
  const addComment = useBoardStore((s) => s.addComment);
  const updateComment = useBoardStore((s) => s.updateComment);
  const clearComments = useBoardStore((s) => s.clearComments);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    addComment(card.id, value);
    setText("");
    // Exibe a lista de comentários para o usuário ver o que acabou de salvar.
    setOpen(true);
  };

  const commitEdit = (commentId: string) => {
    const value = draft.trim();
    if (value) updateComment(card.id, commentId, value);
    setEditingId(null);
  };

  return (
    <section data-testid="card-back-activity" className="pb-8">
      <div className="mb-1.5 flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-trello-faint" />
        <h3 className="flex-1 text-sm font-semibold text-trello-navy">Atividade</h3>
        {card.comments.length > 0 && (
          <>
            <button
              onClick={() => setOpen((v) => !v)}
              className="rounded-md bg-black/5 px-2 py-1 text-xs font-medium text-trello-muted hover:bg-black/10"
            >
              {open ? "Ocultar detalhes" : "Mostrar detalhes"}
            </button>
            <button
              onClick={() => setConfirmOpen(true)}
              className="flex items-center gap-1 rounded-md bg-black/5 px-2 py-1 text-xs font-medium text-trello-muted hover:bg-red-50 hover:text-red-600"
              title="Apagar todos os comentários"
            >
              <Trash2 className="h-3 w-3" />
              Limpar tudo
            </button>
          </>
        )}
      </div>

      {!open && (
        <div className="flex items-start gap-2">
          <Avatar initials="VC" color="#0079BF" size="sm" title="Você" />
          <div className="flex-1">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
              }}
              placeholder="Escreva um comentário…"
              rows={2}
              className="bg-white text-sm"
            />
            {text.trim() && (
              <Button size="sm" className="mt-1.5" onClick={submit}>
                Salvar
              </Button>
            )}
          </div>
        </div>
      )}

      {open && (
        <ul className="flex flex-col gap-2.5">
          {card.comments.map((comment) => (
            <li key={comment.id} className="group flex items-start gap-2">
              <Avatar
                initials={comment.memberInitials}
                color={comment.memberColor}
                size="sm"
                title={comment.memberName}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-trello-faint">
                  <span className="font-semibold text-trello-navy">{comment.memberName}</span>{" "}
                  · {formatRelative(comment.date)}
                </p>
                {editingId === comment.id ? (
                  <div className="mt-0.5 flex flex-col gap-1.5">
                    <Textarea
                      autoFocus
                      rows={3}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      className="bg-white text-sm"
                    />
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={() => commitEdit(comment.id)}>
                        Salvar
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="mt-0.5 cursor-text rounded-lg bg-white p-2 text-sm leading-5 text-trello-navy shadow-card"
                    title="Clique para editar"
                    onClick={() => {
                      setEditingId(comment.id);
                      setDraft(comment.text);
                    }}
                  >
                    <ReactMarkdown>{comment.text}</ReactMarkdown>
                  </div>
                )}
              </div>
            </li>
          ))}
          {card.comments.length === 0 && (
            <p className="text-sm text-trello-faint">Nenhum comentário ainda.</p>
          )}
        </ul>
      )}

      {/* Confirmação de limpar todos os comentários */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader className="px-5 pt-5">
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-600" />
              Limpar todos os comentários
            </DialogTitle>
          </DialogHeader>
          <div className="px-5">
            <p className="text-sm text-trello-muted">
              Tem certeza que quer apagar todos os comentários deste card? Essa ação não pode
              ser desfeita.
            </p>
          </div>
          <DialogFooter className="px-5 pb-5">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                clearComments(card.id);
                setConfirmOpen(false);
                setOpen(false);
                toast.info("Comentários removidos");
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              Limpar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
