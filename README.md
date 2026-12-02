# OpenKanban

Quadro Kanban pessoal que replica a UX e as funcionalidades do Trello — incluindo
features que lá são pagas: **Visualizações de Calendário/Timeline** e
**Automações estilo Butler**.

Construído com **React + TypeScript + Vite**, **Tailwind CSS** (estética shadcn/ui),
**@dnd-kit**, **Zustand** + **React Query**, e **Express** para persistência.

> ⚠️ Projeto educacional/pessoal. Nenhum código-fonte do Trello foi copiado: apenas
> a *lógica* e a *arquitetura* foram estudadas (com ferramentas de engenharia
> reversa, docs públicas e inspeção de runtime em boards públicos) e reimplementadas
> de forma independente.

---

## 🔎 Investigação prévia (REA + inspeção de runtime)

Antes de codar cada feature, o comportamento do Trello foi investigado com o CLI do
[REA](https://github.com/morluto/rea) (`analyze-web-bundle` sobre o bundle público de
`trello.com`) e com inspeção de runtime (Playwright MCP) em um board público
("Trello Development Roadmap", acessível sem login). Resumo das evidências:

### 1. Drag & Drop e ordenação (`pos`)

- **Runtime (API real)**: cards com `pos` `40959.5` (ponto médio entre vizinhos),
  `65535`, `131071`, `196607`; listas com `11.293176710605621`, `22.586...` (floats).
- **Estática (REA, `board-route.js` mód. 769305)**: buffer `Es:()=>16384`; inserção
  no fim `prev + 16384`; no início `next - 16384` (ou `next/2` se `< 32768`);
  entre vizinhos com folga `>= 32768` → `next - 16384`; senão **ponto médio**
  `(prev + next)/2`; lista vazia → `0x800000000000` (2⁴⁷). Se a posição atual do
  card já está entre os vizinhos, ela é **mantida** (otimização de no-op).
- **Otimista**: mutações GraphQL com `cache.modify({ fields:{ idList, pos },
  optimistic:!0 })`, `optimisticResponse:{ updateCard:{...} }`, `bulkMoveCards`
  com `pos.toString()`, e `waitForId` para IDs temporários de cards recém-criados.
- **Motor de drag**: o Trello atual usa DnD nativo customizado
  (`dataTransfer.setDragImage`, listeners `pointermove`/`dragend`, estado
  `dropTargets`) — não react-beautiful-dnd. Aqui usamos **@dnd-kit** (mais moderno,
  multi-container) — `src/components/board/BoardView.tsx`.

**Implementação**: `src/lib/position.ts` — mesma lógica fracionária (buffer 2¹⁴,
ponto médio, manter posição se já entre vizinhos), com a evidência citada nos
comentários. Persistência otimista no Zustand + sync debounced (ver trade-offs).

### 2. Card Back (modal de detalhes)

- **DOM (runtime)**: dialog modal (`role=dialog`, `aria-modal`) com testids
  `card-back-header`, `card-back-title-input`, `description-content-area`,
  `card-back-panel` (sidebar), `card-back-activity-button`; layout = coluna
  principal + painel lateral direito.
- **Lazy loading**: a chamada de board usa `card_checklist_checkItems=none` —
  os itens de checklist **não** vêm no carregamento inicial do board; o card back
  os carrega sob demanda. (No nosso app local os dados já vêm completos; a
  estrutura de seções e o fluxo de edição seguem o mesmo desenho.)

**Implementação**: `src/components/card/CardModal.tsx` + `CardTitle`,
`CardDescription` (Markdown via react-markdown), `ChecklistSection` (barra de
progresso), `AttachmentsSection`, `CommentsSection`, `CardSidebar`
("Adicionar ao card" + "Ações").

### 3. Automações (Butler)

- **Estática (REA)**: rotas `/b/{shortLink}/{slug}/butler`; tipos GraphQL
  `automationsUsage`, `automationLogs`, `automationsWorkspaceLogs`,
  `automationTimezone`, `changeButtonAutomationBoardVisibility` — regras **vivem no
  servidor** e são avaliadas por um serviço externo quando eventos ocorrem, com
  histórico de execuções registrado.

**Implementação**: `src/automation/engine.ts` — reproduz a semântica localmente:
um *event bus* interno (subscription do Zustand) detecta transições
(card movido/adicionado/concluído) e dispara regras habilitadas. Painel no menu do
board (`src/components/automation/`): gatilhos (`cardMovedToList`,
`cardAddedToList`, `cardDueComplete`) + ações encadeáveis (definir prazo, marcar
conclusão, adicionar/remover etiqueta, mover card, criar checklist, definir campo
personalizado, comentar) + histórico de execuções. Testado em runtime: mover um
card para "Concluído" dispara "definir prazo → marcar conclusão → comentar".

### 4. Visualizações pagas (Calendário/Timeline)

- **Estática (REA)**: as views são rotas SPA do mesmo bundle
  (`/b/{short}/{slug}/calendar-view/{year}/{month}/{day}`, `timeline`, `table`,
  `dashboard`) que **reutilizam os dados do board** — sem chamada de API separada.

**Implementação**: `CalendarView` (react-big-calendar lendo `due`/`start`) e
`TimelineView` (grid CSS por lista com barras `start→due`), ambas consumindo os
mesmos cards do store, via `ViewSwitcher` no header.

### 5. Visual (CSS público)

Lista com `width: 270px`, cards `border-radius: 8px`, paleta `#1868db`/`#051524`;
badges do card front (`card-front-badges`): prazo (relativo, vermelho se atrasado,
verde se concluído), checklist `x/y` + barra, descrição, comentários, anexos.

---

## 🚀 Rodando

```bash
# 1. instalar dependências (raiz + servidor)
npm install
cd server && npm install && cd ..

# 2. subir servidor (Express, porta 3011) + web (Vite, porta 5173)
npm run dev

# abrir http://localhost:5173
```

Sem o servidor, o app funciona em **modo offline (demo)** com o seed local —
o banner "Modo offline" aparece no topo. O servidor persiste em
`server/data/db.json` (recriado a partir de `shared/*-seed.json` na primeira
execução; apague a pasta `server/data` para resetar o demo).

Build de produção: `npm run build` → `dist/`.

---

## 🧱 Estrutura

```
shared/            seed compartilhado (servidor e fallback offline do cliente)
server/            Express + persistência JSON (GET/PUT /api/board)
src/
  types/trello.ts        schema (Board, List, Card, Checklist, CustomField, Automation*)
  lib/position.ts        indexação fracionária (algoritmo evidenciado)
  lib/api.ts             cliente HTTP + nota sobre sincronização
  store/board-store.ts   Zustand: estado otimista + persistência debounced
  store/ui-store.ts      view aberta, filtros, toasts, menu
  automation/engine.ts   motor Butler (event bus interno + logs)
  components/
    board/     BoardView (dnd-kit), ListColumn, CardItem, composers, header, menu
    card/      CardModal (card back) e seções (descrição, checklist, anexos…)
    views/     CalendarView, TimelineView, ViewSwitcher
    automation/ Painel, editor de regras, logs
    ui/        primitivos estilo shadcn (Radix + Tailwind)
```

## 📦 Stack

| Camada | Escolha |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| UI/UX | Tailwind CSS + primitivos estilo shadcn/ui (Radix) |
| Drag & Drop | `@dnd-kit/core` + `@dnd-kit/sortable` |
| Estado | Zustand (estado otimista do board) + React Query (sincronização inicial) |
| Backend | Express (mock real, persistência JSON) |
| Calendário | `react-big-calendar` (date-fns, pt-BR) |
| Markdown | `react-markdown` |

## ⚖️ Trade-offs documentados

- **Sync**: o Trello envia mutações por entidade (GraphQL `updateCard`,
  `bulkMoveCards`) com atualização otimista imediata e sem debounce no drop. Aqui,
  para um app pessoal, a UI é otimista no Zustand e a persistência é **debounced
  (600 ms)** com o quadro completo (`PUT /api/board`) — mesmo resultado visual,
  payload mais simples.
- **Lazy loading de checkItems**: o Trello não baixa os itens de checklist no load
  do board (`checkItems=none`); localmente os dados já vêm completos do servidor
  (trade-off de simplicidade, o formato de API permanece compatível).
- **Butler**: no Trello as regras são avaliadas no servidor; aqui o motor roda no
  cliente (um único usuário) — mesma semântica de gatilhos/ações e histórico.

## ✅ Features (incluindo "pagas" no Trello)

- Board Kanban com DnD entre listas, indexação fracionária, atualização otimista
- Card back: descrição Markdown, checklists com progresso, anexos (simulados),
  comentários, capas, etiquetas, prazos, membros — **com rolagem do conteúdo**
- **Checklists completos**: renomear checklist e itens, recolher/expandir itens,
  reordenar itens e checklists (arrastar pela alça)
- **Reversão automática de conclusão**: mover um card concluído para fora da
  lista onde foi concluído desfaz o sinal verde (`dueComplete`) automaticamente —
  evita o estado "preso" ao mover um card para a coluna de concluído sem querer
- **Datas completas**: data de início + data de entrega + lembrete com
  notificação do navegador no dia/hora escolhidos
- **Membros do quadro**: adicionar/remover membros no menu; avatares dos membros
  visíveis direto na frente do card
- **Anexos reais**: anexar por link (vídeo/site/drive) ou arquivo do computador
- **Fundo do quadro**: cores ou imagem enviada pelo usuário
- **Painel Produtividade**: dashboard com conclusão por membro, tarefas
  atrasadas, cards por lista e uso de etiquetas por coluna
- **Prioridade do Backlog**: ranking automático top-down (P1 = mais crítico);
  o indicador acompanha o card quando ele sai da coluna
- **Automações estilo Butler** com histórico de execuções
- **Visualizações de Calendário e Linha do tempo**
- **Arquivamento de cards**: cards arquivados ficam ocultos do quadro e podem ser
  reativados (ou excluídos definitivamente) no menu; cards arquivados há mais de
  30 dias são excluídos automaticamente no carregamento
- **Atalhos rápidos no card** (ícone de lápis no canto superior direito): painel
  flutuante para adicionar membros, alternar etiquetas, definir prazo, criar
  checklist e anexo sem abrir o card completo
- Filtros por etiqueta (AND) e busca, fundos de board, modo offline com seed local
- **Atividade**: editar comentário clicando no texto + botão "Limpar tudo" com
  confirmação
- **Confete de meta cumprida**: checklist 100% e card movido para a coluna de
  concluído
- **Tempo parado por coluna**: badge com há quanto tempo o card está na coluna
  (reinicia ao trocar de coluna, exceto ao voltar para onde já estava)
- **Membros**: renomear, reordenar, e-mail (Google Agenda) e líder com coroa
  (máx. 3, coroa única)
- **Google Agenda por membro (iCal)**: vincule o link público iCal do membro no
  menu → Membros; os eventos aparecem na view **Calendário** junto dos prazos
  dos cards (sincronização só de leitura, sem OAuth, sem credenciais armazenadas)
- **Coluna Concluído agrupada por data de conclusão** (Hoje/Ontem/dd/mm/aaaa)
- **Reordenar colunas**: arraste pelo cabeçalho da coluna
- **Registro @spaceui configurado** (components.json) com MCP shadcn
  (opencode.json); componentes `spaceui` instalados em `src/components/spaceui/`

---

## Como executar (jeito fácil, para qualquer usuário)

### Linux (Zorin/Ubuntu)
1. Dê permissão de execução (uma vez): `chmod +x start.sh`.
2. Dê dois cliques no atalho **OpenKanban** da Área de Trabalho ou no menu de aplicativos.
   - Se o atalho ainda não existir, rode uma vez: `bash install-desktop.sh`.
3. O app abre no navegador em `http://localhost:3111`.
   - Na primeira execução ele instala dependências e compila (pode levar alguns minutos).
   - Nas próximas, abre em poucos segundos.

### Windows
- Dê dois cliques em `start.bat`.
- O app abre no navegador em `http://localhost:3111`.

### macOS
- `chmod +x start.sh && ./start.sh`

Os dados ficam locais em `server/data/` (quadros + backups). Para levar os dados
para outro computador, use **Exportar JSON** / **Importar** no menu do quadro.

> Observação: o launcher usa a porta **3111** para não conflitar com o modo
> desenvolvimento (Vite em 5173 / API em 3011).

---

## Modo nuvem (acessar de qualquer lugar)

O app funciona 100% local por padrão. O modo nuvem é **opcional** e usa
[Supabase](https://supabase.com) (Postgres + Auth) + deploy estático na
[Vercel](https://vercel.com) (ou Netlify/Cloudflare Pages).

### 1. Criar o projeto no Supabase
1. Crie um projeto em https://supabase.com.
2. Abra **SQL Editor** e execute o conteúdo de `supabase/schema.sql`.
3. Em **Authentication → Providers → Email**, deixe o login por e-mail habilitado.
4. Em **Authentication → URL Configuration**, adicione a URL do deploy
   (ex.: `https://seu-app.vercel.app`) em **Site URL** e **Redirect URLs**.

### 2. Configurar as variáveis
Copie `.env.example` para `.env.local` e preencha:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA-ANON-KEY
```

Use **somente a chave `anon` (pública)**. Nunca coloque a `service_role` no front.

### 3. Rodar localmente em modo nuvem
```bash
npm run dev
```
Sem as variáveis, o app continua em modo local (JSON). Com as variáveis, pede
login por e-mail e salva no Supabase.

### 4. Deploy (Vercel)
1. Importe o repositório na Vercel.
2. Adicione as duas variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Build command: `npm run build` — Output: `dist` (já configurado em `vercel.json`).

---

## 🗓️ Google Agenda por membro (iCal)

A integração com o Google Agenda usa **link iCal público** (`.ics`) — sem OAuth,
sem projeto no Google Cloud, sem nenhuma credencial armazenada. **Só leitura.**

**Como vincular:**
1. No Google Agenda, abra a agenda do membro → **Configurações** → na seção
   *Integrar a agenda*, copie a **URL secreta no formato iCal** (ou a URL pública
   iCal, se a agenda for pública).
2. No OpenKanban: **Menu → Membros → vincular Google Agenda…** → cole a URL.
3. Abra a view **Calendário** — os eventos do membro aparecem junto dos prazos
   dos cards.

**Endpoint:** `GET /api/calendar/ics?url=<iCal-url>` (proxy no servidor local;
o servidor busca, valida e cacheia o `.ics` por 1h com `ical.js`; eventos da
janela de 90 dias, incluindo recorrências).

**Segurança:**
- Só **HTTPS**; hosts locais/privados bloqueados (anti-SSRF: `127.0.0.1`,
  `localhost`, `10.x`, `192.168.x`, `172.16–31.x`, `169.254.169.254`, IPv6
  interno; DNS resolvido e re-verificado).
- A URL iCal fica **só no banco local** (`server/data/`, gitignored); nunca vai
  ao GitHub; **nunca é exibida em texto completo** na UI.
- Eventos são buscados sob demanda, cacheados em memória e **não persistidos**.
- O servidor só escuta `127.0.0.1`.

**Limitações:** só leitura (não escreve no Google Agenda); depende da URL iCal
permanecer válida/secreta. Para sincronização bidirecional, a alternativa é
OAuth 2.0 com o escopo `calendar.events`.
