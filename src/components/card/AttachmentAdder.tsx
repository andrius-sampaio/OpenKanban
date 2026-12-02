import { useState, type ReactNode } from "react";
import { Link2, FileUp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useBoardStore } from "@/store/board-store";
import { toast } from "@/store/ui-store";
import type { Card } from "@/types/trello";

/**
 * Adiciona anexo ao card: link (vídeo, site, drive…) ou arquivo do computador
 * (mantido como object URL na sessão, sem upload real).
 */
export function AttachmentAdder({ card, children }: { card: Card; children: ReactNode }) {
  const addAttachment = useBoardStore((s) => s.addAttachment);
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");

  const addLink = () => {
    const url = link.trim();
    if (!url) return;
    const name = linkName(url);
    addAttachment(card.id, {
      name,
      url,
      bytes: null,
      mimeType: null,
      edgeColor: "#0079BF",
      isUpload: false,
    });
    toast.success(`Link "${name}" adicionado`);
    setLink("");
    setOpen(false);
  };

  const pickFile = (file: File) => {
    addAttachment(card.id, {
      name: file.name,
      url: URL.createObjectURL(file),
      bytes: file.size,
      mimeType: file.type || null,
      edgeColor: "#519839",
      isUpload: true,
    });
    toast.success(`Arquivo "${file.name}" adicionado`);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="px-2 py-1.5 text-xs font-semibold text-trello-faint">Adicionar anexo</p>
        <div className="flex flex-col gap-2 p-2">
          <label className="text-xs font-semibold text-trello-muted">Inserir link</label>
          <div className="flex gap-1.5">
            <Input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addLink()}
              placeholder="https://… (vídeo, site, drive)"
              className="h-8 min-w-0 flex-1 text-sm"
            />
            <Button size="sm" onClick={addLink} disabled={!link.trim()}>
              <Link2 className="h-3.5 w-3.5" />
              Adicionar
            </Button>
          </div>

          <div className="flex items-center gap-2 py-1">
            <span className="h-px flex-1 bg-black/10" />
            <span className="text-[11px] font-semibold text-trello-faint">ou</span>
            <span className="h-px flex-1 bg-black/10" />
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-black/20 px-2 py-2.5 text-sm text-trello-navy hover:bg-black/5">
            <FileUp className="h-4 w-4 text-trello-faint" />
            Escolher arquivo do computador
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) pickFile(file);
                e.target.value = "";
              }}
            />
          </label>
          <p className="text-[11px] leading-4 text-trello-faint">
            Arquivos ficam disponíveis nesta sessão (app pessoal, sem storage em nuvem).
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function linkName(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.split("/").filter(Boolean).pop();
    return path ? decodeURIComponent(path) || u.hostname : u.hostname;
  } catch {
    return url.length > 48 ? `${url.slice(0, 48)}…` : url;
  }
}
