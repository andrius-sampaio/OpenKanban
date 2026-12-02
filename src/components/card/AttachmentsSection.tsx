import { Paperclip, Plus, Trash2, FileText, Image as ImageIcon, Link2 } from "lucide-react";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";
import { formatBytes, formatRelative } from "@/lib/format";
import { AttachmentAdder } from "./AttachmentAdder";
import type { Card } from "@/types/trello";

function AttachmentIcon({ mime, isUpload }: { mime: string | null; isUpload: boolean }) {
  if (mime?.startsWith("image/")) return <ImageIcon className="h-4 w-4" />;
  if (mime?.startsWith("text/")) return <FileText className="h-4 w-4" />;
  if (!isUpload) return <Link2 className="h-4 w-4" />;
  return <FileText className="h-4 w-4" />;
}

/** Seção de anexos: link ou arquivo do computador (objeto URL na sessão). */
export function AttachmentsSection({ card }: { card: Card }) {
  const deleteAttachment = useBoardStore((s) => s.deleteAttachment);
  const setCardCover = useBoardStore((s) => s.setCardCover);

  const isOpenable = (url: string) => url !== "#" && (url.startsWith("http") || url.startsWith("blob:"));

  return (
    <section data-testid="card-back-attachments" className="mb-4">
      <div className="mb-1.5 flex items-center gap-2">
        <Paperclip className="h-4 w-4 text-trello-faint" />
        <h3 className="flex-1 text-sm font-semibold text-trello-navy">Anexos</h3>
      </div>

      {card.attachments.length === 0 ? (
        <AttachmentAdder card={card}>
          <button className="flex w-full items-center gap-1.5 rounded-lg bg-black/5 px-3 py-2 text-left text-sm text-trello-faint hover:bg-black/10">
            <Plus className="h-3.5 w-3.5" />
            Adicionar um anexo…
          </button>
        </AttachmentAdder>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {card.attachments.map((att) => (
            <li
              key={att.id}
              className="group flex items-center gap-2.5 rounded-lg bg-white p-2 shadow-card"
            >
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-white"
                style={{ backgroundColor: att.edgeColor || "#838C91" }}
              >
                <AttachmentIcon mime={att.mimeType} isUpload={att.isUpload} />
              </span>
              <div className="min-w-0 flex-1">
                {isOpenable(att.url) ? (
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-sm font-semibold text-trello-blue hover:underline"
                  >
                    {att.name}
                  </a>
                ) : (
                  <p className="truncate text-sm font-semibold text-trello-blue">{att.name}</p>
                )}
                <p className="text-xs text-trello-faint">
                  {att.isUpload ? "Arquivo" : "Link"} · {formatRelative(att.date)}
                  {att.bytes != null && ` · ${formatBytes(att.bytes)}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  onClick={() => {
                    setCardCover(card.id, { idAttachment: att.id, color: null });
                    toast.info("Anexo definido como capa");
                  }}
                  className="rounded px-1.5 py-1 text-xs text-trello-faint hover:bg-black/10"
                  title="Tornar capa"
                >
                  Capa
                </button>
                <button
                  onClick={() => deleteAttachment(card.id, att.id)}
                  className="grid h-6 w-6 place-items-center rounded text-trello-faint hover:bg-red-50 hover:text-red-600"
                  aria-label="Excluir anexo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {card.attachments.length > 0 && (
        <div className="mt-1.5">
          <AttachmentAdder card={card}>
            <button className="flex w-full items-center gap-1.5 rounded-lg bg-black/5 px-3 py-2 text-left text-sm text-trello-faint hover:bg-black/10">
              <Plus className="h-3.5 w-3.5" />
              Adicionar outro anexo…
            </button>
          </AttachmentAdder>
        </div>
      )}
    </section>
  );
}
