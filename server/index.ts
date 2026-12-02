/**
 * Servidor de persistência do OpenKanban.
 *
 * Persistência em JSON local. Suporta múltiplos quadros (boards), backup,
 * export/import. Mantém compatibilidade com /api/board (quadro ativo).
 */
import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { exec } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const BOARDS_DIR = path.join(DATA_DIR, "boards");
const BACKUPS_DIR = path.join(DATA_DIR, "backups");
const ACTIVE_FILE = path.join(DATA_DIR, "active-board.json");
const LEGACY_DB = path.join(DATA_DIR, "db.json");
const SEED_BOARD = path.join(__dirname, "..", "shared", "board-seed.json");
const SEED_LISTS = path.join(__dirname, "..", "shared", "lists-seed.json");
const SEED_CARDS = path.join(__dirname, "..", "shared", "cards-seed.json");

type AnyObj = Record<string, unknown>;
interface BoardPayload { board: AnyObj; lists: unknown[]; cards: unknown[]; schemaVersion?: number }

function ensureDirs() {
  fs.mkdirSync(BOARDS_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
}
function writeJson(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf-8");
}

function boardFile(id: string) {
  return path.join(BOARDS_DIR, `${id}.json`);
}

function nowIso() { return new Date().toISOString(); }

function normalizePayload(payload: BoardPayload): BoardPayload {
  const board = { ...(payload.board ?? {}) } as AnyObj;
  if (!board.id) board.id = `board-${Date.now()}`;
  if (!board.schemaVersion) board.schemaVersion = 2;
  if (!board.createdAt) board.createdAt = nowIso();
  board.updatedAt = nowIso();
  return { schemaVersion: 2, board, lists: payload.lists ?? [], cards: payload.cards ?? [] };
}

function seedPayload(): BoardPayload {
  const board = readJson<AnyObj>(SEED_BOARD);
  const lists = readJson<unknown[]>(SEED_LISTS);
  const cards = readJson<unknown[]>(SEED_CARDS);
  return normalizePayload({ board, lists, cards, schemaVersion: 2 });
}

function listBoardFiles(): string[] {
  ensureDirs();
  return fs.readdirSync(BOARDS_DIR).filter((f) => f.endsWith(".json"));
}

function getActiveBoardId(): string | null {
  if (fs.existsSync(ACTIVE_FILE)) {
    try {
      const data = readJson<{ id?: string }>(ACTIVE_FILE);
      return data.id ?? null;
    } catch { return null; }
  }
  return null;
}
function setActiveBoardId(id: string) { writeJson(ACTIVE_FILE, { id }); }

function loadPayload(id: string): BoardPayload | null {
  const file = boardFile(id);
  if (!fs.existsSync(file)) return null;
  try { return normalizePayload(readJson<BoardPayload>(file)); } catch { return null; }
}

function savePayload(id: string, payload: BoardPayload) {
  const normalized = normalizePayload(payload);
  (normalized.board as AnyObj).id = id;
  writeJson(boardFile(id), normalized);
  return normalized;
}

function ensureBootstrapped() {
  ensureDirs();
  const files = listBoardFiles();
  if (files.length > 0) {
    const active = getActiveBoardId();
    if (!active || !fs.existsSync(boardFile(active))) {
      const first = path.basename(files[0], ".json");
      setActiveBoardId(first);
    }
    return;
  }

  // Migra db.json legado ou cria seed
  if (fs.existsSync(LEGACY_DB)) {
    try {
      const legacy = normalizePayload(readJson<BoardPayload>(LEGACY_DB));
      const id = String((legacy.board as AnyObj).id ?? "board-main");
      (legacy.board as AnyObj).id = id;
      writeJson(boardFile(id), legacy);
      setActiveBoardId(id);
      return;
    } catch {
      // cai para seed
    }
  }

  const seeded = seedPayload();
  const id = String((seeded.board as AnyObj).id ?? "board-main");
  (seeded.board as AnyObj).id = id;
  writeJson(boardFile(id), seeded);
  setActiveBoardId(id);
}

function summaryOf(payload: BoardPayload) {
  const b = payload.board as AnyObj;
  return {
    id: b.id,
    name: b.name ?? "Sem nome",
    desc: b.desc ?? "",
    updatedAt: b.updatedAt ?? null,
    createdAt: b.createdAt ?? null,
    prefs: b.prefs ?? {},
  };
}

function makeBackup(reason: string) {
  ensureDirs();
  const stamp = nowIso().replace(/[:.]/g, "-");
  const dir = path.join(BACKUPS_DIR, stamp);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of listBoardFiles()) {
    fs.copyFileSync(path.join(BOARDS_DIR, f), path.join(dir, f));
  }
  writeJson(path.join(dir, "meta.json"), { reason, createdAt: nowIso() });
  return { dir, createdAt: nowIso() };
}

ensureBootstrapped();

const app = express();
app.use(cors());
app.use(express.json({ limit: "8mb" }));

// --- Boards (multi) ---
app.get("/api/boards", (_req, res) => {
  const activeId = getActiveBoardId();
  const boards = listBoardFiles().map((f) => {
    const id = path.basename(f, ".json");
    const payload = loadPayload(id);
    return payload ? summaryOf(payload) : { id, name: id };
  });
  res.json({ activeBoardId: activeId, boards });
});

app.post("/api/boards", (req, res) => {
  const body = (req.body ?? {}) as { name?: string; template?: "blank" | "seed" | "personal" | "study" | "freelance" };
  const template = body.template ?? "blank";
  const name = (body.name ?? "").trim() || "Novo quadro";
  const id = `board-${Date.now().toString(36)}`;
  let payload: BoardPayload;

  if (template === "seed" || template === "personal") {
    payload = seedPayload();
    (payload.board as AnyObj).name = name || (payload.board as AnyObj).name;
  } else if (template === "study") {
    payload = normalizePayload({
      board: { id, name, desc: "Quadro de estudos", prefs: { permissionLevel: "private", background: "linear-gradient(135deg, #0079BF 0%, #00AECC 100%)", backgroundImage: null }, members: [], labels: defaultLabels(id), automations: [], automationLogs: [], dateLastActivity: nowIso(), dateLastView: nowIso(), closed: false, shortLink: id.slice(-6), shortUrl: "" },
      lists: mkLists(id, ["A estudar", "Estudando", "Revisar", "Concluído"]),
      cards: [],
    });
  } else if (template === "freelance") {
    payload = normalizePayload({
      board: { id, name, desc: "Quadro freelance", prefs: { permissionLevel: "private", background: "linear-gradient(135deg, #1D2125 0%, #344563 100%)", backgroundImage: null }, members: [], labels: defaultLabels(id), automations: [], automationLogs: [], dateLastActivity: nowIso(), dateLastView: nowIso(), closed: false, shortLink: id.slice(-6), shortUrl: "" },
      lists: mkLists(id, ["Backlog", "Proposta", "Em execução", "Revisão", "Entregue"]),
      cards: [],
    });
  } else {
    payload = normalizePayload({
      board: { id, name, desc: "", prefs: { permissionLevel: "private", background: "#0079BF", backgroundImage: null }, members: [], labels: defaultLabels(id), automations: [], automationLogs: [], dateLastActivity: nowIso(), dateLastView: nowIso(), closed: false, shortLink: id.slice(-6), shortUrl: "" },
      lists: mkLists(id, ["A fazer", "Em andamento", "Concluído"]),
      cards: [],
    });
  }

  (payload.board as AnyObj).id = id;
  (payload.board as AnyObj).name = name;
  const saved = savePayload(id, payload);
  setActiveBoardId(id);
  res.json({ ok: true, board: summaryOf(saved) });
});

function defaultLabels(boardId: string) {
  const colors = ["green","yellow","orange","red","purple","blue"];
  const names = ["Prioridade","Em progresso","Atenção","Bloqueado","Ideia","Info"];
  return colors.map((color, i) => ({ id: `${boardId}-l${i+1}`, idBoard: boardId, name: names[i], color }));
}
function mkLists(boardId: string, names: string[]) {
  return names.map((name, i) => ({ id: `${boardId}-list-${i+1}`, name, closed: false, idBoard: boardId, pos: (i+1)*16384, subscribed: false }));
}

app.post("/api/boards/:id/activate", (req, res) => {
  const id = String(req.params.id);
  if (!fs.existsSync(boardFile(id))) { res.status(404).json({ error: "board não encontrado" }); return; }
  setActiveBoardId(id);
  res.json({ ok: true, activeBoardId: id });
});

app.delete("/api/boards/:id", (req, res) => {
  const id = String(req.params.id);
  const files = listBoardFiles();
  if (files.length <= 1) { res.status(400).json({ error: "não é possível excluir o único quadro" }); return; }
  if (!fs.existsSync(boardFile(id))) { res.status(404).json({ error: "board não encontrado" }); return; }
  makeBackup(`before-delete-${id}`);
  fs.unlinkSync(boardFile(id));
  const active = getActiveBoardId();
  if (active === id) {
    const next = listBoardFiles()[0];
    if (next) setActiveBoardId(path.basename(next, ".json"));
  }
  res.json({ ok: true });
});

// --- Active board compat + by id ---
app.get("/api/board", (req, res) => {
  const id = String(req.query.boardId ?? getActiveBoardId() ?? "");
  const payload = loadPayload(id);
  if (!payload) { res.status(404).json({ error: "board não encontrado" }); return; }
  res.json(payload);
});

app.put("/api/board", (req, res) => {
  const body = req.body as BoardPayload;
  if (!body?.board) { res.status(400).json({ error: "board obrigatório" }); return; }
  const requested = String(req.query.boardId ?? (body.board as AnyObj).id ?? getActiveBoardId() ?? "");
  if (!requested) { res.status(400).json({ error: "boardId ausente" }); return; }
  const saved = savePayload(requested, body);
  if (!getActiveBoardId()) setActiveBoardId(requested);
  res.json({ ok: true, board: summaryOf(saved) });
});

// --- Export/Import/Backup ---
app.get("/api/board/export", (req, res) => {
  const id = String(req.query.boardId ?? getActiveBoardId() ?? "");
  const payload = loadPayload(id);
  if (!payload) { res.status(404).json({ error: "board não encontrado" }); return; }
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", `attachment; filename="${id}-export.json"`);
  res.json(payload);
});

app.post("/api/board/import", (req, res) => {
  const body = req.body as BoardPayload;
  if (!body?.board) { res.status(400).json({ error: "payload inválido" }); return; }
  makeBackup("before-import");
  const id = String((body.board as AnyObj).id ?? `board-${Date.now().toString(36)}`);
  (body.board as AnyObj).id = id;
  const saved = savePayload(id, body);
  setActiveBoardId(id);
  res.json({ ok: true, board: summaryOf(saved) });
});

app.post("/api/backups", (_req, res) => {
  const backup = makeBackup("manual");
  res.json({ ok: true, ...backup });
});

app.get("/api/backups", (_req, res) => {
  ensureDirs();
  const items = fs.readdirSync(BACKUPS_DIR)
    .filter((n) => fs.statSync(path.join(BACKUPS_DIR, n)).isDirectory())
    .sort()
    .reverse()
    .slice(0, 20)
    .map((name) => {
      const metaFile = path.join(BACKUPS_DIR, name, "meta.json");
      const meta = fs.existsSync(metaFile) ? readJson<AnyObj>(metaFile) : {};
      return { name, ...meta };
    });
  res.json({ backups: items });
});

// ---------------------------------------------------------------------------
// Produção: serve o build do Vite (dist) para uso "clicar e abrir".
// Em desenvolvimento o front roda no Vite (5173) e só a API é usada aqui.
// ---------------------------------------------------------------------------
const DIST_DIR = path.join(__dirname, "..", "dist");
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

const PORT = Number(process.env.PORT ?? 3011);
// Vinculado apenas a localhost: evita expor a API/dados na rede local.
app.listen(PORT, "127.0.0.1", () => {
  const url = `http://localhost:${PORT}`;
  console.log(`[openkanban-server] ${url} (boards: ${BOARDS_DIR})`);
  if (process.env.OPEN_BROWSER === "1") {
    const cmd =
      process.platform === "win32"
        ? `start "" "${url}"`
        : process.platform === "darwin"
          ? `open "${url}"`
          : `xdg-open "${url}"`;
    exec(cmd, (err) => {
      if (err) console.warn(`[openkanban-server] não foi possível abrir o navegador: ${err.message}`);
    });
  }
});
