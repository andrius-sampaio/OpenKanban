import { format, formatDistanceToNow, isToday, isTomorrow, isYesterday, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

/**
 * Data relativa no estilo Trello: "hoje", "amanhã", "ontem" ou "12 de jun"
 * Evidência UX: badges de prazo no card front usam rótulos relativos.
 */
export function formatDue(date: string | null): string {
  if (!date) return "";
  const d = parseISO(date);
  if (isToday(d)) return "hoje";
  if (isTomorrow(d)) return "amanhã";
  if (isYesterday(d)) return "ontem";
  return format(d, "d 'de' MMM", { locale: ptBR });
}

/** Formato curto para o badge do card: "12/06" ou "12 de jun" (com ano se diferente). */
export function formatDueShort(date: string | null): string {
  if (!date) return "";
  const d = parseISO(date);
  const withYear = d.getFullYear() !== new Date().getFullYear();
  return format(d, withYear ? "dd/MM/yy" : "dd/MM", { locale: ptBR });
}

export function formatRelative(date: string): string {
  return formatDistanceToNow(parseISO(date), { addSuffix: true, locale: ptBR });
}

export function formatDateTime(date: string): string {
  return format(parseISO(date), "d 'de' MMM 'de' yyyy 'às' HH:mm", { locale: ptBR });
}

export function formatBytes(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Data de fim de dia (prazo no Trello vence às 23:59). */
export function endOfDay(d: Date = new Date()): string {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x.toISOString();
}

export function addDaysISO(days: number, from: Date = new Date()): string {
  const x = new Date(from);
  x.setDate(x.getDate() + days);
  x.setHours(23, 59, 59, 999);
  return x.toISOString();
}

/** YYYY-MM-DD (para inputs date). */
export function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const d = parseISO(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Mascara um e-mail para exibição (ex.: "ana.souza@gmail.com" → "an•••••@g•••••••.com").
 * O valor completo nunca aparece na UI; só existe no banco local e no input de edição.
 */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return email.replace(/./g, "•");
  const maskUser = (u: string) =>
    u.length <= 2 ? u[0] + "•".repeat(Math.max(u.length - 1, 1)) : u.slice(0, 2) + "•".repeat(u.length - 2);
  const domainParts = domain.split(".");
  const maskedDomain = domainParts
    .map((part, i) =>
      i === domainParts.length - 1
        ? part
        : part[0] + "•".repeat(Math.max(part.length - 1, 1)),
    )
    .join(".");
  return `${maskUser(user)}@${maskedDomain}`;
}

export function fromDateInput(input: string, endOfDayMode = true): string {
  const d = parseISO(`${input}T12:00:00`);
  if (endOfDayMode) d.setHours(23, 59, 59, 999);
  else d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** YYYY-MM-DDTHH:mm (para inputs datetime-local). */
export function toDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = parseISO(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Converte YYYY-MM-DDTHH:mm em ISO. */
export function fromDateTimeInput(input: string): string {
  const d = parseISO(input);
  return d.toISOString();
}

/** "Parado desde" em unidades compactas: "5min", "3h", "2d", "1sem", "2meses". */
export function formatStalledSince(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.now() - parseISO(iso).getTime();
  if (ms < 0) return "agora";
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `${min}min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks}sem`;
  const months = Math.floor(days / 30);
  return `${months} ${months === 1 ? "mês" : "meses"}`;
}
