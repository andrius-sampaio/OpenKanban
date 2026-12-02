/**
 * Servidor de persistência do OpenKanban.
 *
 * Backend mínimo com persistência em JSON (server/data/db.json), simulando a
 * função do Trello API (`GET /1/board/{id}` / mutações). A sincronização do
 * cliente é otimista: o servidor apenas recebe o estado consolidado.
 */
import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const SEED_FILE = path.join(__dirname, "..", "shared", "board-seed.json");

interface BoardSeed {
  id: string;
  [key: string]: unknown;
}

interface DbShape {
  board: BoardSeed;
  lists: unknown[];
  cards: unknown[];
}

let db: DbShape;

function loadDb(): DbShape {
  if (fs.existsSync(DB_FILE)) {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf-8")) as DbShape;
  }
  const seed = JSON.parse(fs.readFileSync(SEED_FILE, "utf-8")) as BoardSeed;
  const lists = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "shared", "lists-seed.json"), "utf-8"),
  ) as unknown[];
  const cards = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "shared", "cards-seed.json"), "utf-8"),
  ) as unknown[];
  const fresh: DbShape = { board: seed, lists, cards };
  persist(fresh);
  return fresh;
}

function persist(next: DbShape) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(next, null, 2), "utf-8");
}

db = loadDb();

const app = express();
app.use(cors());
app.use(express.json({ limit: "4mb" }));

app.get("/api/board", (_req, res) => {
  res.json({ board: db.board, lists: db.lists, cards: db.cards });
});

app.put("/api/board", (req, res) => {
  const body = req.body as { board?: BoardSeed; lists?: unknown[]; cards?: unknown[] };
  if (!body?.board) {
    res.status(400).json({ error: "board obrigatório" });
    return;
  }
  db = {
    board: body.board,
    lists: body.lists ?? db.lists,
    cards: body.cards ?? db.cards,
  };
  persist(db);
  res.json({ ok: true });
});

const PORT = Number(process.env.PORT ?? 3011);
app.listen(PORT, () => {
  console.log(`[openkanban-server] http://localhost:${PORT} (db: ${DB_FILE})`);
});
