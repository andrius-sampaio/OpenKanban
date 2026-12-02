import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { useUiStore, type Toast } from "@/store/ui-store";
import { cn } from "@/lib/cn";

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useUiStore((s) => s.dismissToast);
  const Icon =
    toast.kind === "success" ? CheckCircle2 : toast.kind === "error" ? AlertCircle : Info;
  return (
    <button
      onClick={() => dismiss(toast.id)}
      className={cn(
        "pointer-events-auto flex w-80 items-start gap-2 rounded-lg border-l-4 bg-white p-3 text-left text-sm text-trello-navy shadow-popover",
        toast.kind === "success" && "border-l-green-500",
        toast.kind === "error" && "border-l-red-500",
        toast.kind === "info" && "border-l-trello-blue",
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 h-4 w-4 shrink-0",
          toast.kind === "success" && "text-green-600",
          toast.kind === "error" && "text-red-600",
          toast.kind === "info" && "text-trello-blue",
        )}
      />
      <span>{toast.message}</span>
    </button>
  );
}

export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
