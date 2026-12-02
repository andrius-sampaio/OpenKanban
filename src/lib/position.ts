/**
 * Indexação fracionária (fractional indexing) — implementação independente do
 * mesmo algoritmo público usado pelo Trello.
 *
 * Evidências coletadas na investigação:
 * 1. REA (análise estática do bundle público `board-route.js`, módulo 769305):
 *    `Es:()=>16384` (buffer), inserção = `(prev.pos+next.pos)/2` quando não há
 *    folga, `prev+16384` ao anexar no fim, `next-16384` ao inserir no início
 *    (ou `next/2` se < 32768), `0x800000000000` (2^47) para lista vazia.
 * 2. API em board público (runtime): cards com pos "40959.5" (ponto médio
 *    entre vizinhos), "65535", "131071", "196607" — espaçamento de 2^16 em
 *    dados históricos. Listas: "11.29", "22.59", "45.17" (floats).
 * 3. Docs públicas da API: `pos` aceita `top`, `bottom` ou float positivo.
 */

export const POS_BUFFER = 16384; // 2^14 — espaço reservado entre vizinhos
export const POS_THRESHOLD = 32768; // 2 * buffer — folga considerada "suficiente"
export const POS_EMPTY_LIST = 2 ** 47; // 0x800000000000 — primeira posição

/**
 * Calcula a posição entre dois vizinhos.
 * @param prev pos do item anterior (null = início da lista)
 * @param next pos do item seguinte (null = fim da lista)
 * @param own  pos atual do item que está sendo movido (mantida se já estiver entre vizinhos)
 */
export function posBetween(
  prev: number | null,
  next: number | null,
  own?: number | null,
): number {
  if (prev == null && next == null) return POS_EMPTY_LIST;
  if (next == null) {
    if (own != null && prev != null && own > prev) return own;
    return (prev ?? -POS_BUFFER) + POS_BUFFER;
  }
  if (own != null && prev != null && own > prev && own < next) return own;
  if (prev == null) {
    return next >= POS_THRESHOLD ? next - POS_BUFFER : next / 2;
  }
  if (next - prev >= POS_THRESHOLD) {
    return prev > POS_EMPTY_LIST ? prev + POS_BUFFER : next - POS_BUFFER;
  }
  return (next + prev) / 2;
}

/**
 * Posição para inserir um item no índice `index` de uma lista ordenada por pos.
 * @param ordered itens ordenados por pos
 * @param index   índice de destino (0..length)
 * @param own     pos atual do item movido (se existir)
 */
export function calcPosForInsert(
  ordered: { pos: number }[],
  index: number,
  own?: number | null,
): number {
  const clamped = Math.min(Math.max(index, 0), ordered.length);
  const prev = clamped > 0 ? ordered[clamped - 1].pos : null;
  const next = clamped < ordered.length ? ordered[clamped].pos : null;
  return posBetween(prev, next, own);
}

/** Ordena cópia de uma coleção por pos (ordem estável por id). */
export function sortByPos<T extends { pos: number; id?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.pos - b.pos || (a.id ?? "").localeCompare(b.id ?? ""));
}
