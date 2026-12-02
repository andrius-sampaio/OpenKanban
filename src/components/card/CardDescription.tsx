import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { AlignLeft } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Card } from "@/types/trello";

/** Descrição do card com suporte a Markdown (evidência: description-content-area). */
export function CardDescription({ card }: { card: Card }) {
  const updateCard = useBoardStore((s) => s.updateCard);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(card.desc);

  // Sincroniza o estado local quando outro card é aberto no mesmo modal
  // (o componente não remonta ao trocar de card).
  useEffect(() => {
    setValue(card.desc);
    setEditing(false);
  }, [card.id, card.desc]);

  const hasDesc = card.desc.trim().length > 0;

  const save = () => {
    setEditing(false);
    if (value !== card.desc) updateCard(card.id, { desc: value });
  };

  return (
    <section className="mb-4">
      <div className="mb-1.5 flex items-center gap-2">
        <AlignLeft className="h-4 w-4 text-trello-faint" />
        <h3 className="text-sm font-semibold text-trello-navy">Descrição</h3>
        {hasDesc && !editing && (
          <button
            onClick={() => {
              setValue(card.desc);
              setEditing(true);
            }}
            className="rounded-md bg-black/5 px-2 py-1 text-xs font-medium text-trello-muted hover:bg-black/10"
          >
            Editar
          </button>
        )}
      </div>

      {!hasDesc && !editing ? (
        <button
          onClick={() => setEditing(true)}
          className="w-full rounded-lg bg-black/5 px-3 py-2 text-left text-sm text-trello-faint transition-colors hover:bg-black/10"
        >
          Adicionar uma descrição mais detalhada…
        </button>
      ) : editing ? (
        <div data-testid="description-content-area" className="flex flex-col gap-2">
          <Textarea
            autoFocus
            rows={5}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Adicionar uma descrição mais detalhada… Markdown é suportado."
            className="bg-white text-sm"
          />
          <div className="flex gap-1.5">
            <Button size="sm" onClick={save}>
              Salvar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setValue(card.desc);
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div
          data-testid="description-content-area"
          className="cursor-pointer rounded-lg px-3 py-2 text-sm leading-6 text-trello-navy"
          onClick={() => {
            setValue(card.desc);
            setEditing(true);
          }}
        >
          <ReactMarkdown
            components={{
              h1: (p) => <h1 className="mb-1 mt-3 text-base font-bold first:mt-0" {...p} />,
              h2: (p) => <h2 className="mb-1 mt-3 text-sm font-bold first:mt-0" {...p} />,
              h3: (p) => <h3 className="mb-1 mt-2 text-sm font-bold first:mt-0" {...p} />,
              p: (p) => <p className="my-1 first:mt-0" {...p} />,
              ul: (p) => <ul className="my-1 list-disc pl-5" {...p} />,
              ol: (p) => <ol className="my-1 list-decimal pl-5" {...p} />,
              li: (p) => <li className="my-0.5" {...p} />,
              blockquote: (p) => (
                <blockquote className="my-1 border-l-4 border-black/20 pl-3 text-trello-muted" {...p} />
              ),
              code: (p) => (
                <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[13px]" {...p} />
              ),
              a: (p) => <a className="text-trello-blue underline" {...p} />,
            }}
          >
            {card.desc}
          </ReactMarkdown>
        </div>
      )}
    </section>
  );
}
