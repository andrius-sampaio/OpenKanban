import { useEffect } from "react";
import { useUiStore, type ViewKind } from "@/store/ui-store";

const ORDER: ViewKind[] = ["board", "today", "flow", "calendar", "timeline", "productivity"];
const MAP: Record<string, ViewKind> = {
  "1": "board",
  "2": "today",
  "3": "flow",
  "4": "calendar",
  "5": "timeline",
  "6": "productivity",
};

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (el.isContentEditable) return true;
  return !!el.closest?.("[contenteditable='true']");
}

export function useViewShortcuts() {
  const setView = useUiStore((s) => s.setView);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      const view = MAP[e.key];
      if (view) {
        e.preventDefault();
        setView(view);
        return;
      }

      if (e.key === "]" || e.key === "[") {
        e.preventDefault();
        const current = useUiStore.getState().view;
        const idx = Math.max(0, ORDER.indexOf(current));
        const next = e.key === "]" ? (idx + 1) % ORDER.length : (idx - 1 + ORDER.length) % ORDER.length;
        setView(ORDER[next]);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setView]);
}
