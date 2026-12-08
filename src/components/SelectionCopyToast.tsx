import { useEffect, useRef, useState } from "react";

type ToastState = { x: number; y: number; show: boolean; key: number };

/**
 * Copia automaticamente qualquer texto selecionado e mostra um aviso
 * próximo ao ponteiro do mouse.
 */
export function SelectionCopyToast() {
  const [toast, setToast] = useState<ToastState>({ x: 0, y: 0, show: false, key: 0 });
  const lastTextRef = useRef("");
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const posRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      posRef.current = { x: e.clientX, y: e.clientY };
    };

    const showToast = () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      const { x, y } = posRef.current;
      setToast((s) => ({ x, y, show: true, key: s.key + 1 }));
      hideTimer.current = setTimeout(() => {
        setToast((s) => ({ ...s, show: false }));
      }, 1200);
    };

    const maybeCopySelection = async () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? "";
      if (!text || text.length < 2) return;
      if (text === lastTextRef.current) return;

      // Evita copiar quando o usuário está selecionando dentro de campos editáveis
      // de forma incidental? Não — o pedido é copiar qualquer seleção.
      try {
        await navigator.clipboard.writeText(text);
        lastTextRef.current = text;
        showToast();
      } catch {
        // Fallback silencioso (clipboard pode não estar disponível).
      }
    };

    const onMouseUp = () => {
      // Pequeno atraso para a seleção estabilizar.
      setTimeout(() => void maybeCopySelection(), 10);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      // Suporta seleção por teclado (Shift+setas, Ctrl+A, etc.)
      if (e.key.startsWith("Arrow") || e.key === "a" || e.key === "A" || e.key === "End" || e.key === "Home") {
        setTimeout(() => void maybeCopySelection(), 10);
      }
    };

    const onSelectionCleared = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? "";
      if (!text) lastTextRef.current = "";
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("selectionchange", onSelectionCleared);

    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("selectionchange", onSelectionCleared);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  if (!toast.show) return null;

  const left = Math.min(toast.x + 14, window.innerWidth - 140);
  const top = Math.max(toast.y - 36, 8);

  return (
    <div
      key={toast.key}
      className="pointer-events-none fixed z-[9999] rounded-md bg-[#172B4D] px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
      style={{ left, top }}
    >
      Texto copiado
    </div>
  );
}
