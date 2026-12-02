/**
 * Schema de dados — nomenclatura inspirada na API REST pública do Trello
 * (evidência: chamada `GET /1/board/{id}?cards=visible&card_fields=...,pos,...&lists=open`
 * capturada em board público). Campos: idBoard, idList, pos, due, start, idLabels,
 * cover, badges, checklists, attachments.
 */

export type ID = string;

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

export interface Member {
  id: ID;
  username: string;
  fullName: string;
  initials: string;
  avatarColor: string;
  /** Líder do quadro (máx. 3): ganha uma coroa ao lado do nome/avatar. */
  isLeader?: boolean;
  /** E-mail do membro (opcional; armazenado só localmente, exibido mascarado). */
  email?: string;
  /**
   * Link público iCal do Google Agenda do membro (formato `.ics`).
   * Usado para sincronizar eventos com a view Calendário.
   * Segredo pessoal: armazenado só no banco local (nunca commitado).
   */
  calendarUrl?: string;
}

export type BoardPermissionLevel = "private" | "public" | "organization";

export type BoardRole = "owner" | "editor" | "viewer";

export interface BoardPrefs {
  permissionLevel: BoardPermissionLevel;
  background: string; // cor de fundo do quadro (hex)
  backgroundImage?: string | null;
  cardAging?: boolean;
}

export interface Board {
  id: ID;
  nodeId?: string;
  name: string;
  desc: string;
  closed: boolean;
  shortLink: string;
  shortUrl: string;
  prefs: BoardPrefs;
  members: Member[];
  labels: Label[];
  automations: AutomationRule[];
  automationLogs: AutomationLog[];
  dateLastActivity: string;
  dateLastView: string;
  schemaVersion?: number;
  createdAt?: string;
  updatedAt?: string;
  /** Dono do quadro (modo nuvem). */
  ownerId?: ID;
  /** Papel do usuário atual no quadro. */
  role?: BoardRole;
}

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

export interface List {
  id: ID;
  name: string;
  closed: boolean;
  idBoard: ID;
  /** Posição fracionária (float). Evidência: listas com pos 11.29, 22.59, 45.17... */
  pos: number;
  subscribed?: boolean;
  softLimit?: number | null;
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export type CoverColor =
  | "blue"
  | "green"
  | "orange"
  | "purple"
  | "red"
  | "yellow"
  | "pink"
  | "lime"
  | "sky"
  | "black"
  | "g_ocean"
  | "g_sunset"
  | "g_forest"
  | "g_grape"
  | "g_night"
  | "g_aurora";

export interface CardCover {
  idAttachment: ID | null;
  color: CoverColor | null;
  size: "normal" | "full";
  brightness: "light" | "dark";
}

/** Badges computados (como no campo `badges` da API do Trello). */
export interface CardBadges {
  checkItems: number;
  checkItemsChecked: number;
  comments: number;
  attachments: number;
  description: boolean;
  due: string | null;
  dueComplete: boolean;
  start: string | null;
  votes: number;
}

export interface CardLink {
  id: ID;
  toCardId: ID;
  type: "next" | "prev";
}

export interface Card {
  id: ID;
  idShort: number;
  idBoard: ID;
  idList: ID;
  name: string;
  desc: string;
  closed: boolean;
  /** Posição fracionária (float). Evidência: "40959.5", "65535", "131071"... */
  pos: number;
  due: string | null;
  dueComplete: boolean;
  /** Lista onde o card foi marcado como concluído (para reversão automática). */
  dueCompleteListId?: ID;
  /** Data de arquivamento (card fechado). Após 30 dias é excluído automaticamente. */
  archivedAt?: string;
  /** Prioridade definida pela ordem do card no Backlog (P1 = mais crítico). */
  backlogPriority?: number;
  /** Lembrete: data/hora para notificação do navegador. */
  reminderAt?: string;
  /** Lembrete já disparado (evita notificações repetidas). */
  reminderFired?: boolean;
  /**
   * Timestamp de entrada em cada lista (por id). Ao voltar para uma lista onde
   * o card já esteve, o timestamp é preservado (evita "fraude" de zerar o
   * relógio saindo e voltando).
   */
  listEntries?: Record<string, string>;
  start: string | null;
  idLabels: ID[];
  idMembers: ID[];
  cover: CardCover;
  idAttachmentCover: ID | null;
  badges: CardBadges;
  checklists: Checklist[];
  attachments: Attachment[];
  comments: CardComment[];
  url?: string;
  dateLastActivity: string;
  /** Links simples de fluxo (próximo card). */
  links?: CardLink[];
  /** Marca visual para card crítico no fluxo. */
  critical?: boolean;
}

// ---------------------------------------------------------------------------
// Checklists
// ---------------------------------------------------------------------------

export type CheckItemState = "complete" | "incomplete";

export interface CheckItem {
  id: ID;
  name: string;
  pos: number;
  state: CheckItemState;
  due: string | null;
}

export interface Checklist {
  id: ID;
  name: string;
  idBoard: ID;
  idCard: ID;
  pos: number;
  checkItems: CheckItem[];
}

// ---------------------------------------------------------------------------
// Attachments & Comments
// ---------------------------------------------------------------------------

export interface Attachment {
  id: ID;
  name: string;
  url: string;
  date: string;
  bytes: number | null;
  mimeType: string | null;
  pos: number;
  edgeColor: string;
  isUpload: boolean;
}

export interface CardComment {
  id: ID;
  idMember: ID;
  memberName: string;
  memberInitials: string;
  memberColor: string;
  text: string;
  date: string;
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export type LabelColor =
  | "green"
  | "yellow"
  | "orange"
  | "red"
  | "purple"
  | "blue"
  | "sky"
  | "lime"
  | "pink"
  | "black";

export interface Label {
  id: ID;
  idBoard: ID;
  name: string;
  color: LabelColor;
}



// ---------------------------------------------------------------------------
// Automação (simulação do Butler)
// ---------------------------------------------------------------------------

export type AutomationTrigger =
  | { type: "cardMovedToList"; idList: ID | "any" }
  | { type: "cardAddedToList"; idList: ID | "any" }
  | { type: "cardDueComplete"; idList: ID | "any" };

export type AutomationAction =
  | { type: "setDueDate"; mode: "now" | "inDays"; days?: number }
  | { type: "markDueComplete" }
  | { type: "addLabel"; idLabel: ID }
  | { type: "removeLabel"; idLabel: ID }
  | { type: "moveCard"; idList: ID }
  | { type: "addChecklist"; name: string }
  | { type: "addComment"; text: string };

export interface AutomationRule {
  id: ID;
  name: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  actions: AutomationAction[];
  runCount: number;
  lastRunAt?: string;
}

export interface AutomationLog {
  id: ID;
  ruleId: ID;
  ruleName: string;
  cardName: string;
  at: string;
  actions: string[];
}
