#!/usr/bin/env node
/**
 * Deploy estático do OpenKanban na Vercel usando a API.
 * Uso: npm run deploy
 *
 * Configuração (nesta ordem):
 *  - VERCEL_TOKEN (env) ou ~/.config/openkanban/vercel-token
 *  - VERCEL_TEAM_ID (env) ou ~/.config/openkanban/vercel.json { teamId }
 *  - VERCEL_PROJECT (env) ou ~/.config/openkanban/vercel.json { project }
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const HOME = os.homedir();
const CONFIG_DIR = path.join(HOME, ".config", "openkanban");

function readIfExists(file) {
  try { return fs.readFileSync(file, "utf8").trim(); } catch { return ""; }
}

function readConfig() {
  try { return JSON.parse(readIfExists(path.join(CONFIG_DIR, "vercel.json")) || "{}"); } catch { return {}; }
}

const token = process.env.VERCEL_TOKEN || readIfExists(path.join(CONFIG_DIR, "vercel-token"));
const config = readConfig();
const teamId = process.env.VERCEL_TEAM_ID || config.teamId || "";
const project = process.env.VERCEL_PROJECT || config.project || "openkanban";

if (!token) {
  console.error("Token da Vercel não encontrado. Defina VERCEL_TOKEN ou salve em ~/.config/openkanban/vercel-token");
  process.exit(1);
}

const dist = path.resolve("dist");
if (!fs.existsSync(path.join(dist, "index.html"))) {
  console.error("Build não encontrado. Rode `npm run build` antes do deploy.");
  process.exit(1);
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(dist).map((full) => ({
  file: path.relative(dist, full).split(path.sep).join("/"),
  data: fs.readFileSync(full).toString("base64"),
  encoding: "base64",
}));

const qs = new URLSearchParams();
if (teamId) qs.set("teamId", teamId);
qs.set("forceNew", "1");

const response = await fetch(`https://api.vercel.com/v13/deployments?${qs}`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    name: project,
    files,
    target: "production",
    projectSettings: { framework: null },
  }),
});

const text = await response.text();
let json = {};
try { json = JSON.parse(text); } catch {}
if (!response.ok) {
  console.error(`Falha no deploy (${response.status}):`, json.error || text.slice(0, 500));
  process.exit(1);
}

const id = json.id;
console.log(`Deploy criado: ${json.url}`);

async function status() {
  const q = new URLSearchParams();
  if (teamId) q.set("teamId", teamId);
  const res = await fetch(`https://api.vercel.com/v13/deployments/${id}?${q}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

for (let i = 0; i < 60; i++) {
  const s = await status();
  if (s.readyState === "READY") {
    const aliases = Array.isArray(s.alias) ? s.alias : [];
    console.log("Deploy pronto ✅");
    if (aliases.length) console.log("Aliases:", aliases.join(", "));
    process.exit(0);
  }
  if (s.readyState === "ERROR" || s.readyState === "CANCELED") {
    console.error("Deploy falhou:", s.errorMessage || s.errorCode || s.readyState);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 2000));
}

console.log("Deploy ainda em andamento. Acompanhe no painel da Vercel.");
