export const EVENT_DOCUMENT_KINDS = [
  "posted",
  "log",
  "diary",
  "broadcast",
  "echo",
  "graffiti",
  "voicemail",
  "newspaper",
] as const;

export type EventDocumentKind = (typeof EVENT_DOCUMENT_KINDS)[number];

export type DocumentShape = "block" | "spray" | "transcript" | "column";

export interface EventDocumentForm {
  kind: EventDocumentKind;
  label: string;
  register: "human";
  shape: DocumentShape;
  minWords: number;
  maxWords: number;
}

export const DOCUMENT_FORMS: Record<EventDocumentKind, EventDocumentForm> = {
  posted: {
    kind: "posted",
    label: "Posted document",
    register: "human",
    shape: "block",
    minWords: 10,
    maxWords: 160,
  },
  log: {
    kind: "log",
    label: "Working log",
    register: "human",
    shape: "block",
    minWords: 10,
    maxWords: 120,
  },
  diary: {
    kind: "diary",
    label: "Diary page",
    register: "human",
    shape: "block",
    minWords: 20,
    maxWords: 160,
  },
  broadcast: {
    kind: "broadcast",
    label: "Broadcast transcript",
    register: "human",
    shape: "block",
    minWords: 20,
    maxWords: 160,
  },
  echo: {
    kind: "echo",
    label: "ECHO fragment",
    register: "human",
    shape: "block",
    minWords: 10,
    maxWords: 120,
  },
  graffiti: {
    kind: "graffiti",
    label: "Graffiti",
    register: "human",
    shape: "spray",
    minWords: 5,
    maxWords: 40,
  },
  voicemail: {
    kind: "voicemail",
    label: "Voicemail transcript",
    register: "human",
    shape: "transcript",
    minWords: 20,
    maxWords: 80,
  },
  newspaper: {
    kind: "newspaper",
    label: "Newspaper item",
    register: "human",
    shape: "column",
    minWords: 60,
    maxWords: 160,
  },
};

export function isEventDocumentKind(value: string): value is EventDocumentKind {
  return (EVENT_DOCUMENT_KINDS as readonly string[]).includes(value);
}

export function documentWords(body: string): number {
  return body.split(/\s+/).filter(Boolean).length;
}

export function lintDocument(kind: EventDocumentKind, body: string): string[] {
  const errors: string[] = [];
  const words = documentWords(body);
  if (words === 0) return ["empty document"];
  const form = DOCUMENT_FORMS[kind];
  if (words < form.minWords || words > form.maxWords) {
    errors.push(`${words} words outside ${form.minWords}-${form.maxWords}`);
  }
  if (kind === "graffiti" && body.split("\n").filter((line) => line.trim()).length > 6) {
    errors.push("graffiti over six lines");
  }
  if (kind === "voicemail" && !/^\[\d{1,2}:\d{2}\]/m.test(body)) {
    errors.push("voicemail without a timestamp");
  }
  if (kind === "newspaper" && body.split("\n").filter((line) => line.trim()).length < 2) {
    errors.push("newspaper without a column");
  }
  return errors;
}
