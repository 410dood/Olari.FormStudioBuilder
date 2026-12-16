/* Signers, places and the guided signing turn (v0.15.0).
 *
 * The same model as the PDF form widget (mendix.PdfTemplateDesigner 0.9.0,
 * src/signers.ts), carried by a Form Studio component instead of a PDF field:
 *
 *   component.type     "signature"
 *   component.signer   "sigline.<client|staff|other>[.n]"   ("" = anyone, not tracked)
 *   component.signPart "signature" | "initials" | "date" | "name" | "title"
 *   component.placeNo  the k of an initials place (unique per signer in the form)
 *
 * The server derives the place key from those three: <signer>,
 * <signer>.initials.<k>, <signer>.date, <signer>.name, <signer>.title. The
 * values come back in the token context under exactly those keys, plus
 * "__lines" (the signer states) and "__paper" (signing style Simple).
 *
 * A place is one piece of HTML (renderPlaceHtml) in the fill form, the
 * document preview and the printed output. The guided turn (TurnHost) works on
 * that HTML in the page, so it spans every widget instance of a document.
 *
 * 0.16.0:
 * - An empty place that nobody can sign any more says why ("Not signed",
 *   "Waived", "Not initialed"; emptyPlaceReason).
 * - "Filled in by": a simple question with `owner` = a signer key is filled in
 *   by that signer during their turn. The turn asks for it in its bar and
 *   sends it in `answers` ({componentKey: value}).
 */
import {
  type PointerEvent as ReactPointerEvent,
  Fragment,
  ReactElement,
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from "react";
import { createPortal } from "react-dom";
import { useTurnPad } from "./sigweb";

export type SignerKind = "client" | "staff" | "other";
export type SignPart = "signature" | "initials" | "date" | "name" | "title";

export interface SignerRef {
  /** "sigline.client", "sigline.staff.2" */
  key: string;
  kind: SignerKind;
  /** the name the customer gave the signer ("Client", "Witness") */
  title: string;
}

/** What the server tells the fill view about each signer of a document. */
export interface LineState {
  key: string;
  kind: SignerKind;
  title: string;
  /** who signs, for the greeting; may be empty */
  name: string;
  step: number;
  /** "open" | "signed" | "waived" */
  status: string;
  /** true when the line may be signed now (its step is open) */
  turn: boolean;
  places: Record<string, string>;
  /** what the signer agrees to, shown when they sign ("" = none) */
  statement: string;
}

/** The signing properties of a component, as the place renderer needs them. */
export interface PlaceSpec {
  cid: string;
  signer: string;
  part: SignPart;
  placeNo: number;
  label: string;
  required: boolean;
}

const SIGNER_KEY = /^sigline\.(client|staff|other)(?:\.\d+)?$/;
/** A signer of the document type that has no box on a template: its signature
 *  prints at the end ("sigline.page.1"). Its kind comes with the state. */
const PAGE_LINE_KEY = /^sigline\.page\.\d+$/;
export const SIGN_PARTS: SignPart[] = [
  "signature",
  "initials",
  "date",
  "name",
  "title"
];
export const PART_LABEL: Record<SignPart, string> = {
  signature: "Signature",
  initials: "Initials",
  date: "Date signed",
  name: "Printed name",
  title: "Title"
};
export const KIND_LABEL: Record<SignerKind, string> = {
  client: "Client",
  staff: "Staff",
  other: "Other"
};

export function signerKindOfKey(key: unknown): SignerKind | null {
  if (typeof key !== "string") {
    return null;
  }
  const match = SIGNER_KEY.exec(key.trim());
  return match ? (match[1] as SignerKind) : null;
}

export function normalizeSignerKey(value: unknown): string | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  return signerKindOfKey(text) ? text : undefined;
}

export function normalizeSignPart(value: unknown): SignPart | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  return (SIGN_PARTS as string[]).includes(text)
    ? (text as SignPart)
    : undefined;
}

/** The key the server uses for a place (PDF widget key grammar). */
export function placeKeyOf(spec: {
  signer: string;
  part: SignPart;
  placeNo: number;
}): string {
  if (spec.part === "initials") {
    return `${spec.signer}.initials.${spec.placeNo || 1}`;
  }
  return spec.part === "signature"
    ? spec.signer
    : `${spec.signer}.${spec.part}`;
}

export function parseLineStates(raw: unknown): LineState[] {
  let list: unknown = raw;
  if (typeof raw === "string") {
    if (!raw.trim()) {
      return [];
    }
    try {
      list = JSON.parse(raw);
    } catch (_error) {
      return [];
    }
  }
  if (!Array.isArray(list)) {
    return [];
  }
  const lines: LineState[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = item as Record<string, unknown>;
    const key = typeof record.key === "string" ? record.key : "";
    const statedKind =
      typeof record.kind === "string" ? record.kind.trim().toLowerCase() : "";
    const kind =
      signerKindOfKey(key) ||
      (PAGE_LINE_KEY.test(key) &&
      (statedKind === "client" || statedKind === "staff" || statedKind === "other")
        ? (statedKind as SignerKind)
        : null);
    if (!kind) {
      continue;
    }
    const places: Record<string, string> = {};
    if (
      record.places &&
      typeof record.places === "object" &&
      !Array.isArray(record.places)
    ) {
      for (const [placeId, when] of Object.entries(
        record.places as Record<string, unknown>
      )) {
        places[placeId] =
          when === null || when === undefined ? "" : String(when);
      }
    }
    lines.push({
      key,
      kind,
      title:
        typeof record.title === "string" && record.title.trim()
          ? record.title.trim()
          : KIND_LABEL[kind],
      name: typeof record.name === "string" ? record.name.trim() : "",
      step: Number(record.step) || 1,
      status: typeof record.status === "string" ? record.status : "open",
      turn: record.turn === true || record.turn === "true",
      places,
      statement:
        typeof record.statement === "string" ? record.statement.trim() : ""
    });
  }
  return lines;
}

/* ------------------------------------------------------------ signer titles */

/** Titles the widget has been told (designer: the signers source; document:
 *  "__lines"). Module level because the output renderer is a plain function. */
const SIGNER_TITLES: Record<string, string> = {};

export function rememberSignerTitles(
  signers: Array<{ key: string; title: string }>
): void {
  for (const signer of signers) {
    if (signer.key && signer.title) {
      SIGNER_TITLES[signer.key] = signer.title;
    }
  }
}

export function signerTitle(key: string): string {
  const kind = signerKindOfKey(key);
  return SIGNER_TITLES[key] || (kind ? KIND_LABEL[kind] : "Signer");
}

/** The default "Shown to the signer as" text of a new place. */
export function defaultPlaceLabel(part: SignPart, signer: string): string {
  if (!signer) {
    return "Signature";
  }
  const title = signerTitle(signer);
  if (part === "signature") {
    return /signature$/i.test(title) ? title : `${title} signature`;
  }
  return part === "initials" ? `${title} initials` : PART_LABEL[part];
}

/** The next free initials number of a signer on a form. */
export function nextPlaceNo(
  signer: string,
  components: Array<{ signer?: string; signPart?: string; placeNo?: number }>
): number {
  let highest = 0;
  for (const component of components) {
    if (component.signer === signer && component.signPart === "initials") {
      highest = Math.max(highest, Number(component.placeNo) || 0);
    }
  }
  return highest + 1;
}

/* ------------------------------------------------------------ signing state */

export interface SigningState {
  lines: LineState[];
  lineByKey: Record<string, LineState>;
  paper: boolean;
}

const NO_SIGNING: SigningState = { lines: [], lineByKey: {}, paper: false };
const signingCache = new WeakMap<object, SigningState>();

/** The signer states out of a parsed token context (cached per object). */
export function signingStateOf(
  tokens: Record<string, string> | null | undefined
): SigningState {
  if (!tokens) {
    return NO_SIGNING;
  }
  const cached = signingCache.get(tokens);
  if (cached) {
    return cached;
  }
  const rawLines = tokens.__lines;
  const paper = String(tokens.__paper || "") === "true";
  let state = NO_SIGNING;
  if (rawLines || paper) {
    const lines = parseLineStates(rawLines);
    const lineByKey: Record<string, LineState> = {};
    for (const line of lines) {
      lineByKey[line.key] = line;
    }
    rememberSignerTitles(lines);
    state = { lines, lineByKey, paper };
  }
  signingCache.set(tokens, state);
  return state;
}

export interface SigningContextValue {
  tokens: Record<string, string>;
  /** Designer: the form's signers (null = no signers source bound). */
  signers: SignerRef[] | null;
  /** 0.24.0, viewer fill form of a page that runs the signer's own turn
   *  (turnFor set, turnStart auto): the kind of signer whose open signature and
   *  initials places can be tapped to continue to signing. "" / absent = none. */
  turnKind?: string;
}

export const FsSigningContext = createContext<SigningContextValue>({
  tokens: {},
  signers: null
});

/* ------------------------------------------------------------- place output */

function esc(value: unknown): string {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isImageValue(value: string | undefined): boolean {
  return typeof value === "string" && /^data:image\//i.test(value.trim());
}

/** What was put into a box that is an ordinary answer (signing style Simple,
 *  or a signature box not tracked): a drawing, a typed name or plain text. */
export interface PlaceAnswer {
  image?: string;
  typed?: string;
  text?: string;
}

/** The words an empty place shows once nobody can fill it any more. */
export const EMPTY_PLACE_REASON = {
  notSigned: "Not signed",
  waived: "Waived",
  notInitialed: "Not initialed"
} as const;

/** A document has left drafting (it has signer rows) and no signer has an open
 *  turn: it is finished, or nothing can be signed on it any more. */
export function isSigningFinished(state: SigningState): boolean {
  return (
    !state.paper &&
    state.lines.length > 0 &&
    !state.lines.some((line) => line.status === "open" && line.turn)
  );
}

/**
 * Why an EMPTY place stays empty, or "" while somebody can still fill it (the
 * place then keeps its prompt and, for a later step, its fading). Only once the
 * document has left drafting; signing style Simple keeps its plain boxes.
 * - "Not signed": a box that is not tracked (answers are locked after
 *   drafting), a signer who is not on the document, a signer whose line is
 *   still open when nobody has a turn any more, or a signed line whose
 *   signature place is empty.
 * - "Waived": the signer's line was waived (also its date, name and title).
 * - "Not initialed": initials the signer left empty (optional initials).
 * A date, name or title of a signed line that has no value gets no word.
 */
export function emptyPlaceReason(
  spec: Pick<PlaceSpec, "part">,
  state: SigningState,
  line: LineState | undefined,
  answerMode: boolean
): string {
  if (state.paper || state.lines.length === 0) {
    return "";
  }
  if (answerMode || !line) {
    return EMPTY_PLACE_REASON.notSigned;
  }
  if (line.status === "waived") {
    return EMPTY_PLACE_REASON.waived;
  }
  if (line.status === "signed") {
    if (spec.part === "initials") {
      return EMPTY_PLACE_REASON.notInitialed;
    }
    return spec.part === "signature" ? EMPTY_PLACE_REASON.notSigned : "";
  }
  // line still open: only when no signer has a turn any more
  return isSigningFinished(state) ? EMPTY_PLACE_REASON.notSigned : "";
}

/** One place as HTML: the fill form, the document preview, the printed
 *  output and the PDF all show exactly this.
 *  Without `answer` the value comes from the token context (a tracked place
 *  that its signer signs). With `answer` the box shows that answer and no
 *  signer state: signing style Simple, or a signature box not tracked. */
export function renderPlaceHtml(
  spec: PlaceSpec,
  tokens: Record<string, string> | null | undefined,
  answer?: PlaceAnswer | null
): string {
  const values = tokens || {};
  const answerMode = answer !== undefined;
  const state = signingStateOf(values);
  const kind = signerKindOfKey(spec.signer) || "anyone";
  const line = answerMode ? undefined : state.lineByKey[spec.signer];
  const title = line ? line.title : spec.signer ? signerTitle(spec.signer) : "";
  const label = spec.label.trim() || defaultPlaceLabel(spec.part, spec.signer);
  const key = placeKeyOf(spec);
  const isInk = spec.part === "signature" || spec.part === "initials";
  let image = "";
  let text = "";
  if (answerMode) {
    image =
      answer && isImageValue(answer.image) ? (answer.image as string) : "";
    text = answer ? String((isInk ? answer.typed : answer.text) || "") : "";
  } else if (isInk) {
    const value =
      spec.part === "initials"
        ? values[key] || values[`${spec.signer}.initials`] || ""
        : values[key] || "";
    image = isImageValue(value) ? value : "";
  } else {
    text =
      spec.part === "date"
        ? values[key] || values[`${spec.signer}.datetime`] || ""
        : values[key] || "";
  }
  // 0.17.3: the printed name of a signer who still has to sign shows already
  // (the server fills <signer>.name only at signing, so the line read as a
  // missing name while the signer looked at the document). The date stays
  // empty until they sign. Not once nobody can sign any more.
  if (
    !answerMode &&
    spec.part === "name" &&
    !text.trim() &&
    line &&
    line.status === "open" &&
    !isSigningFinished(state)
  ) {
    // line.name is the greeting name (often the first name only): a client's
    // printed name is the full name of the chart; another signer's name shows
    // only when the line carries a full one.
    const full = kind === "client" ? String(values["client.full_name"] || "") : "";
    text = full.trim() || (/\S\s+\S/.test(line.name || "") ? line.name : "");
  }
  const done = isInk ? Boolean(image || text.trim()) : text.trim().length > 0;
  const reason = done ? "" : emptyPlaceReason(spec, state, line, answerMode);
  const waiting = !reason && !!line && line.status === "open" && !line.turn;
  // An empty place that nobody can sign any more says why (0.16.0) instead of
  // keeping its prompt; an empty box alone could mean anything on a finished
  // document.
  const skipped = reason !== "";
  const classes = [
    "fs-place",
    `fs-place--${spec.part}`,
    isInk ? "fs-place--ink" : "fs-place--text",
    `fs-signer--${kind}`,
    done ? "is-done" : "",
    waiting ? "is-waiting" : "",
    skipped ? "is-skipped" : ""
  ]
    .filter(Boolean)
    .join(" ");
  // Only a tracked place carries its signer: the guided turn looks for that.
  const attrs =
    (answerMode
      ? ` data-fs-place="${spec.part}" data-fs-answer="1"`
      : ` data-fs-place="${spec.part}" data-fs-signer="${esc(spec.signer)}"`) +
    ` data-fs-no="${spec.placeNo || 0}" data-fs-cid="${esc(spec.cid)}"` +
    ` data-fs-required="${spec.required ? "1" : "0"}"`;
  const reasonHtml = `<span class="fs-place__reason">${esc(reason)}</span>`;
  if (!isInk) {
    return (
      `<div class="${classes}"${attrs}>` +
      `<div class="fs-place__line">${
        done ? esc(text) : reason ? reasonHtml : "&nbsp;"
      }</div>` +
      `<div class="fs-place__label">${esc(label)}</div>` +
      `</div>`
    );
  }
  const hint = !title
    ? spec.part === "initials"
      ? "Initials"
      : "Sign here"
    : spec.part === "initials"
    ? `${title} initials here`
    : `${title} signs here`;
  const who = answerMode ? "" : values[`${spec.signer}.name`] || "";
  const when = answerMode
    ? ""
    : values[`${spec.signer}.datetime`] || values[`${spec.signer}.date`] || "";
  const meta =
    spec.part === "signature" && done && (who || when)
      ? `<div class="fs-place__meta">e-signed${who ? ` by ${esc(who)}` : ""}${
          when ? ` on ${esc(when)}` : ""
        }</div>`
      : "";
  const body = image
    ? `<img class="fs-place__img" src="${esc(image)}" alt="${esc(label)}" />`
    : done
    ? `<span class="fs-place__typed">${esc(text)}</span>`
    : reason
    ? reasonHtml
    : `<span class="fs-place__hint">${esc(hint)}</span>`;
  return (
    `<div class="${classes}"${attrs}>` +
    `<div class="fs-place__box">` +
    body +
    `<span class="fs-place__turn"></span>` +
    `</div>` +
    `<div class="fs-place__label">${esc(label)}${
      spec.part === "initials" && !spec.required
        ? ' <span class="fs-place__optional">(optional)</span>'
        : ""
    }</div>` +
    meta +
    `</div>`
  );
}

/* ---- 0.24.0: a tap on a signing box in the answer step is "Continue" ----
   The page's Continue button carries the class fs-turn-autostart. While that
   button is on the page (shown, not disabled), an open signature or initials
   place of the signer the page guides is a button in the fill form: it notes
   which box was tapped (window.__olariTurnTap), and presses Continue. When the
   server has taken the answers the turn starts and signs that box first
   (TurnRunner). A refused Continue (required answers missing) starts no turn;
   the note is dropped (clearTurnTap, and it is only good for a short while). */
const TAP_STORE = "__olariTurnTap";
const TURN_TAP_MS = 20 * 1000;
const AUTO_START_SELECTOR = ".fs-turn-autostart";
/** Class of the page button that reopens the answers ("Edit answers"). */
const UNLOCK_SELECTOR = ".fs-turn-unlock";
interface TurnTap {
  cid: string;
  signer: string;
  part: string;
  no: number;
  at: number;
}
function readTurnTap(): TurnTap | null {
  if (typeof window === "undefined") {
    return null;
  }
  const kept = (window as unknown as Record<string, TurnTap | null | undefined>)[
    TAP_STORE
  ];
  return kept && typeof kept === "object" && kept.cid ? kept : null;
}
/** Forget the box that was tapped in the answer step. */
export function clearTurnTap(): void {
  if (typeof window !== "undefined") {
    (window as unknown as Record<string, unknown>)[TAP_STORE] = null;
  }
}
function writeTurnTap(tap: TurnTap): void {
  if (typeof window !== "undefined") {
    (window as unknown as Record<string, unknown>)[TAP_STORE] = tap;
  }
}
function isDisabledElement(element: HTMLElement): boolean {
  return (
    (element as HTMLButtonElement).disabled === true ||
    element.hasAttribute("disabled") ||
    element.getAttribute("aria-disabled") === "true"
  );
}
/** The element to press for a page hook: the element with the class when it is
 *  a button or link itself, else the first one inside it. */
function pressableOf(element: HTMLElement): HTMLElement {
  if (element.matches("button, a, [role='button'], input")) {
    return element;
  }
  return (
    element.querySelector<HTMLElement>("button, a, [role='button']") || element
  );
}
function pageButton(selector: string, mustShow: boolean): HTMLElement | null {
  if (typeof document === "undefined") {
    return null;
  }
  const found = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const item of found) {
    const button = pressableOf(item);
    if (isDisabledElement(button) || isDisabledElement(item)) {
      continue;
    }
    if (mustShow && button.getClientRects().length === 0) {
      continue;
    }
    return button;
  }
  return null;
}
/** The page's Continue button: on the page, shown and not disabled. */
function autoStartButton(): HTMLElement | null {
  return pageButton(AUTO_START_SELECTOR, true);
}
/** The page's "reopen the answers" button: on the page and not disabled (it
 *  may be hidden by the theme; the turn bar presses it). */
function unlockButton(): HTMLElement | null {
  return pageButton(UNLOCK_SELECTOR, false);
}

/* Is the Continue button there? Watched only while a fill form shows a place
   that could be tapped (one observer for the page, one look per frame). */
let autoStartSeen = false;
let autoStartFrame = 0;
let autoStartObserver: MutationObserver | null = null;
const autoStartListeners = new Set<() => void>();
function checkAutoStart(): void {
  autoStartFrame = 0;
  const next = autoStartButton() !== null;
  if (next !== autoStartSeen) {
    autoStartSeen = next;
    autoStartListeners.forEach((listener) => listener());
  }
}
function subscribeAutoStart(listener: () => void): () => void {
  autoStartListeners.add(listener);
  if (!autoStartObserver && typeof document !== "undefined" && document.body) {
    autoStartObserver = new MutationObserver(() => {
      if (!autoStartFrame) {
        autoStartFrame = window.requestAnimationFrame(checkAutoStart);
      }
    });
    autoStartObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled"]
    });
    autoStartSeen = autoStartButton() !== null;
  }
  return () => {
    autoStartListeners.delete(listener);
    if (autoStartListeners.size === 0 && autoStartObserver) {
      autoStartObserver.disconnect();
      autoStartObserver = null;
      if (autoStartFrame) {
        window.cancelAnimationFrame(autoStartFrame);
        autoStartFrame = 0;
      }
      autoStartSeen = false;
    }
  };
}
function subscribeNothing(): () => void {
  return () => undefined;
}
function readAutoStartSeen(): boolean {
  return autoStartSeen;
}
function readNever(): boolean {
  return false;
}

/** A signature or initials place somebody can still sign (no drawing in it,
 *  its line not signed or waived, not signing style Simple). */
function isOpenInkPlace(
  spec: PlaceSpec,
  tokens: Record<string, string> | null | undefined
): boolean {
  if (spec.part !== "signature" && spec.part !== "initials") {
    return false;
  }
  const values = tokens || {};
  const state = signingStateOf(values);
  if (state.paper) {
    return false;
  }
  const key = placeKeyOf(spec);
  const value =
    spec.part === "initials"
      ? values[key] || values[`${spec.signer}.initials`] || ""
      : values[key] || "";
  if (isImageValue(value)) {
    return false;
  }
  // 0.24.1: a draft whose answers were reopened ("Edit answers") still has
  // its signer rows, open and with no turn. That is not a finished document
  // (emptyPlaceReason would say "Not signed"): the box can be signed as soon
  // as the answers are sent again. Only a signer the document has no row for,
  // or a row that is signed or waived, cannot.
  const line = state.lineByKey[spec.signer];
  if (line) {
    return line.status === "open";
  }
  return state.lines.length === 0;
}

/* 0.24.1: answers on their way into the page's data. The fill form writes its
   answers to the Mendix attribute on every change; an instance is listed here
   from that write until the attribute shows the written value. A tap on a
   signing box presses Continue only when none is listed. */
const pendingAnswerWrites = new Set<string>();
export function setAnswerWritePending(instance: string, pending: boolean): void {
  if (pending) {
    pendingAnswerWrites.add(instance);
  } else {
    pendingAnswerWrites.delete(instance);
  }
}
const ANSWER_WRITE_WAIT_MS = 2500;

/* one press of Continue per tap: a second tap while the first is on its way
   does nothing (the page also disables its button while its action runs) */
let tapClickTimer = 0;
function requestTurnStart(spec: PlaceSpec): void {
  if (tapClickTimer || !autoStartButton()) {
    return;
  }
  const before = readTurnTap();
  if (before && Date.now() - before.at < 1500) {
    return;
  }
  writeTurnTap({
    cid: spec.cid,
    signer: spec.signer,
    part: spec.part,
    no: spec.placeNo || 0,
    at: Date.now()
  });
  // an answer still being typed is committed first: the tapped box takes no
  // focus, and a click from code moves none
  const focused = document.activeElement as HTMLElement | null;
  if (focused && focused !== document.body && focused.blur) {
    focused.blur();
  }
  // ... and Continue is pressed once every answer written by a fill form on
  // the page has arrived in the page's data (0.24.1; it was a fixed 60 ms)
  const asked = Date.now();
  const press = (): void => {
    if (
      pendingAnswerWrites.size > 0 &&
      Date.now() - asked < ANSWER_WRITE_WAIT_MS
    ) {
      tapClickTimer = window.setTimeout(press, 30);
      return;
    }
    tapClickTimer = 0;
    const button = autoStartButton();
    const noted = readTurnTap();
    if (!button || !noted) {
      clearTurnTap();
      return;
    }
    // the 20 seconds count from the press
    writeTurnTap({ ...noted, at: Date.now() });
    button.click();
  };
  // first look after the blur's own change (if any) has been handled
  tapClickTimer = window.setTimeout(press, 30);
}

const TURN_SLOT_HTML = '<span class="fs-place__turn"></span>';

/** A place inside the fill form (RJSF widget body). */
export function SignerPlaceField(props: { spec: PlaceSpec }): ReactElement {
  const signing = useContext(FsSigningContext);
  const { spec } = props;
  const turnKind = signing.turnKind || "";
  // 0.24.0: an open box of the signer this page guides can be tapped to
  // continue to signing, while the page's Continue button is there
  const candidate = useMemo(
    () =>
      turnKind !== "" &&
      signerKindOfKey(spec.signer) === turnKind &&
      isOpenInkPlace(spec, signing.tokens),
    [turnKind, spec, signing.tokens]
  );
  const hasContinue = useSyncExternalStore(
    candidate ? subscribeAutoStart : subscribeNothing,
    candidate ? readAutoStartSeen : readNever,
    readNever
  );
  const turnOwner = useSyncExternalStore(subscribeHosts, firstHost, firstHost);
  const tappable = candidate && hasContinue && turnOwner === 0;
  const tapText = spec.part === "initials" ? "Tap to initial" : "Tap to sign";
  // 0.24.2: the same for every other place of a line that is still open (a
  // date, printed name or title, another signer's box) in the fill form of a
  // page that runs the signer's own turn, while no line has a turn: that is
  // the answer step of reopened answers, not a finished document. A place of
  // a line that is signed or waived keeps its own look.
  const draftLook = useMemo(() => {
    if (turnKind === "") {
      return false;
    }
    const state = signingStateOf(signing.tokens);
    const line = state.lineByKey[spec.signer];
    return (
      !state.paper &&
      Boolean(line) &&
      line.status === "open" &&
      !state.lines.some((item) => item.status === "open" && item.turn)
    );
  }, [turnKind, spec.signer, signing.tokens]);
  const html = useMemo(() => {
    // 0.24.1: a box that can be tapped is drawn as on a draft never sent (its
    // prompt, no "Not signed"): the signer rows of reopened answers have no
    // turn, which otherwise reads as a document nobody can sign any more
    const base = renderPlaceHtml(
      spec,
      tappable || draftLook
        ? { ...signing.tokens, __lines: "" }
        : signing.tokens
    );
    // the turn's own "Tap to sign" mark, in the fill form only (never stored)
    return tappable
      ? base.replace(
          TURN_SLOT_HTML,
          `<span class="fs-place__turn" data-turn="todo" data-fs-pretap=""><span>${tapText}</span></span>`
        )
      : base;
  }, [spec, signing.tokens, tappable, draftLook, tapText]);
  if (!tappable) {
    return (
      <div
        className="fs-place-host"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  const caption = spec.label.trim() || defaultPlaceLabel(spec.part, spec.signer);
  return (
    <div
      className="fs-place-host fs-place-host--tap"
      role="button"
      tabIndex={0}
      aria-label={`${tapText}: ${caption}`}
      data-fs-tap={spec.part}
      onClick={(event) => {
        event.preventDefault();
        requestTurnStart(spec);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
          event.preventDefault();
          if (!event.repeat) {
            requestTurnStart(spec);
          }
        }
      }}
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/* --------------------------------------------------- components and places */

/** The parts of a Form Studio component this module reads. */
export interface PlaceComponentLike {
  id: string;
  key: string;
  label: string;
  type: string;
  required: boolean;
  signer?: string;
  signPart?: SignPart;
  placeNo?: number;
}

/** A place that belongs to a signer (the server prints it, the turn walks it). */
export function isSignerPlace(component: {
  type: string;
  signer?: string;
}): boolean {
  return component.type === "signature" && Boolean(component.signer);
}

/** The place a signature component stands for. A label equal to the key is
 *  no caption of its own (the default label of a new component). */
export function placeSpecOf(component: PlaceComponentLike): PlaceSpec {
  const part = component.signer
    ? component.signPart || "signature"
    : "signature";
  const label = component.label === component.key ? "" : component.label || "";
  return {
    cid: component.id,
    signer: component.signer || "",
    part,
    placeNo: part === "initials" ? Number(component.placeNo) || 1 : 0,
    label,
    required:
      part === "initials" ? Boolean(component.required) : part === "signature"
  };
}

/* ---------------------------------------------------------------- ink tools */

/** A drawing cut down to its ink (transparent margins removed). */
export function cropInkDataUrl(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    if (!dataUrl || typeof document === "undefined") {
      resolve(dataUrl);
      return;
    }
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        if (!context || !canvas.width || !canvas.height) {
          resolve(dataUrl);
          return;
        }
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height
        ).data;
        let left = canvas.width;
        let top = canvas.height;
        let right = -1;
        let bottom = -1;
        for (let y = 0; y < canvas.height; y += 1) {
          for (let x = 0; x < canvas.width; x += 1) {
            const offset = (y * canvas.width + x) * 4;
            const inked =
              pixels[offset + 3] > 40 &&
              pixels[offset] + pixels[offset + 1] + pixels[offset + 2] < 600;
            if (inked) {
              if (x < left) {
                left = x;
              }
              if (x > right) {
                right = x;
              }
              if (y < top) {
                top = y;
              }
              if (y > bottom) {
                bottom = y;
              }
            }
          }
        }
        if (right < left || bottom < top) {
          resolve(dataUrl);
          return;
        }
        const margin = 6;
        const sx = Math.max(0, left - margin);
        const sy = Math.max(0, top - margin);
        const sw = Math.min(canvas.width, right + margin + 1) - sx;
        const sh = Math.min(canvas.height, bottom + margin + 1) - sy;
        const out = document.createElement("canvas");
        out.width = sw;
        out.height = sh;
        const outContext = out.getContext("2d");
        if (!outContext) {
          resolve(dataUrl);
          return;
        }
        outContext.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
        resolve(out.toDataURL("image/png"));
      } catch (_error) {
        resolve(dataUrl);
      }
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}

/** A typed name (or initials) as a signature image. */
function typedInkDataUrl(text: string, width: number, height: number): string {
  const value = text.trim();
  if (!value || typeof document === "undefined") {
    return "";
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(40, Math.round(width));
  canvas.height = Math.max(40, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) {
    return "";
  }
  let size = Math.round(canvas.height * 0.5);
  const face = (px: number): string =>
    `italic ${px}px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive, serif`;
  context.font = face(size);
  while (size > 12 && context.measureText(value).width > canvas.width - 20) {
    size -= 2;
    context.font = face(size);
  }
  context.fillStyle = "#000";
  context.textBaseline = "middle";
  context.fillText(value, 10, canvas.height / 2);
  return canvas.toDataURL("image/png");
}

function initialsOfName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .join("")
    .slice(0, 4);
}

function InkPad(props: {
  width: number;
  height: number;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  readOnly?: boolean;
}): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const ownValueRef = useRef("");
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas ? canvas.getContext("2d") : null;
    if (!canvas || !context || props.value === ownValueRef.current) {
      return;
    }
    // a value that did not come from this pad (cleared, typed name, Topaz
    // pad): show it at its own shape, centred (a 500x120 pad image would be
    // squashed in the narrow initials box if stretched)
    ownValueRef.current = props.value;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (props.value) {
      const image = new Image();
      image.onload = () => {
        context.clearRect(0, 0, canvas.width, canvas.height);
        const iw = image.naturalWidth || canvas.width;
        const ih = image.naturalHeight || canvas.height;
        const scale = Math.min(canvas.width / iw, canvas.height / ih);
        const w = iw * scale;
        const h = ih * scale;
        context.drawImage(
          image,
          (canvas.width - w) / 2,
          (canvas.height - h) / 2,
          w,
          h
        );
      };
      image.src = props.value;
    }
  }, [props.value, props.width, props.height]);
  const point = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ): { x: number; y: number } => {
    const canvas = canvasRef.current as HTMLCanvasElement;
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / Math.max(1, box.width)) * canvas.width,
      y: ((event.clientY - box.top) / Math.max(1, box.height)) * canvas.height
    };
  };
  return (
    <div className="fs-turn__canvas" style={{ height: props.height }}>
      <canvas
        ref={canvasRef}
        width={props.width}
        height={props.height}
        aria-label={props.placeholder || "Drawing area"}
        onPointerDown={(event) => {
          if (props.readOnly) {
            return;
          }
          const context = canvasRef.current?.getContext("2d");
          if (!context) {
            return;
          }
          event.preventDefault();
          canvasRef.current?.setPointerCapture(event.pointerId);
          drawingRef.current = true;
          const at = point(event);
          context.lineWidth = 2.4;
          context.lineCap = "round";
          context.lineJoin = "round";
          context.strokeStyle = "#000";
          context.beginPath();
          context.moveTo(at.x, at.y);
          context.lineTo(at.x + 0.1, at.y + 0.1);
          context.stroke();
        }}
        onPointerMove={(event) => {
          if (!drawingRef.current) {
            return;
          }
          const context = canvasRef.current?.getContext("2d");
          if (!context) {
            return;
          }
          event.preventDefault();
          const at = point(event);
          context.lineTo(at.x, at.y);
          context.stroke();
        }}
        onPointerUp={() => {
          if (!drawingRef.current || !canvasRef.current) {
            return;
          }
          drawingRef.current = false;
          const next = canvasRef.current.toDataURL("image/png");
          ownValueRef.current = next;
          props.onChange(next);
        }}
        onPointerCancel={() => {
          drawingRef.current = false;
        }}
      />
      {!props.value && props.placeholder ? (
        <span className="fs-turn__canvas-hint">{props.placeholder}</span>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------- the signer's turn */

/** Class a page button carries to start the turn (shared with the PDF widget). */
const TURN_START_SELECTOR = ".pdf-turn-start";
const BODY_CLASS_ON = "fs-turn-on";
const BODY_CLASS_WALK = "fs-turn-walking";

/* One page can hold several widget instances (one per document section). The
   first eligible instance owns the turn; the others stay silent. */
let hostSeq = 0;
let hostIds: number[] = [];
const hostListeners = new Set<() => void>();
function subscribeHosts(listener: () => void): () => void {
  hostListeners.add(listener);
  return () => {
    hostListeners.delete(listener);
  };
}
function firstHost(): number {
  return hostIds.length ? hostIds[0] : 0;
}
function setHost(id: number, on: boolean): void {
  const has = hostIds.includes(id);
  if (on === has) {
    return;
  }
  hostIds = on ? [...hostIds, id] : hostIds.filter((item) => item !== id);
  hostListeners.forEach((listener) => listener());
}

/* ---- questions a signer fills in during their turn ("Filled in by") ----
   Each viewer instance tells the turn which of its questions belong to a
   signer (with what the turn needs to ask for them). The questions are found
   in the page by data-fs-owner / data-fs-okey (fill form item and document
   preview row); a question that is not on screen is still asked for, after
   the places. */
export interface OwnedQuestion {
  cid: string;
  key: string;
  signer: string;
  type: string;
  label: string;
  required: boolean;
  options: Array<{ value: string; label: string }>;
  multiSelect: boolean;
  dateCapture?: "time" | "datetime";
  /** a date that stores a full date (YYYY-MM-DD); other dates are typed */
  fullDate: boolean;
  multiline: boolean;
  /** the stored answer */
  value: unknown;
}
export type OwnedAnswer = string | number | boolean | string[];

const OWNED_BY_INSTANCE = new Map<string, OwnedQuestion[]>();
const ownedListeners = new Set<() => void>();
function subscribeOwned(listener: () => void): () => void {
  ownedListeners.add(listener);
  return () => {
    ownedListeners.delete(listener);
  };
}
/** A viewer instance's owned questions (null or [] = none). */
export function setOwnedQuestions(
  instance: string,
  questions: OwnedQuestion[] | null
): void {
  const had = OWNED_BY_INSTANCE.has(instance);
  if (questions && questions.length) {
    OWNED_BY_INSTANCE.set(instance, questions);
  } else if (had) {
    OWNED_BY_INSTANCE.delete(instance);
  } else {
    return;
  }
  ownedListeners.forEach((listener) => listener());
}

/** The answer a stored value stands for, in the shape the turn sends. */
export function ownedAnswerOf(
  question: OwnedQuestion,
  raw: unknown
): OwnedAnswer {
  if (question.type === "checkbox") {
    return raw === true || raw === "true";
  }
  if (question.multiSelect) {
    return Array.isArray(raw)
      ? raw.map((item) => String(item)).filter((item) => item !== "")
      : raw == null || raw === ""
      ? []
      : [String(raw)];
  }
  if (question.type === "number") {
    if (typeof raw === "number" && Number.isFinite(raw)) {
      return raw;
    }
    const text = raw == null ? "" : String(raw).trim();
    const parsed = Number(text);
    return text !== "" && Number.isFinite(parsed) ? parsed : "";
  }
  return raw == null ? "" : String(raw);
}

/** An answer that counts as given (a required question can then finish). */
export function isOwnedAnswerGiven(answer: OwnedAnswer): boolean {
  if (typeof answer === "boolean") {
    return answer;
  }
  if (typeof answer === "number") {
    return Number.isFinite(answer);
  }
  if (Array.isArray(answer)) {
    return answer.length > 0;
  }
  return answer.trim() !== "";
}

interface TurnStop {
  uid: string;
  element: HTMLElement | null;
  kind: "signature" | "initials" | "fill";
  placeId: string;
  required: boolean;
  question?: OwnedQuestion;
}

function isShown(element: Element | null): boolean {
  return Boolean(element && element.getClientRects().length > 0);
}

/** The signer's places and questions in the page, in reading order, one per
 *  component of a widget instance (an instance may show its form and its
 *  preview together). Questions not on screen follow at the end. */
function scanStops(signerKey: string): TurnStop[] {
  if (typeof document === "undefined" || !signerKey) {
    return [];
  }
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>(
      ".fs-place--ink[data-fs-signer], [data-fs-owner][data-fs-okey]"
    )
  ).filter(
    (node) =>
      (node.getAttribute("data-fs-signer") ||
        node.getAttribute("data-fs-owner")) === signerKey && isShown(node)
  );
  const roots: Element[] = [];
  const seen = new Set<string>();
  const stops: TurnStop[] = [];
  let signatures = 0;
  const rootIdOf = (root: Element): string => {
    const instance = root.getAttribute("data-fs-instance");
    if (instance) {
      return instance;
    }
    let rootIndex = roots.indexOf(root);
    if (rootIndex < 0) {
      rootIndex = roots.push(root) - 1;
    }
    return `#${rootIndex}`;
  };
  for (const node of nodes) {
    // one widget instance = one root (each carries data-fs-instance)
    const root =
      node.closest("[data-fs-instance]") ||
      node.closest(".rjsf-builder") ||
      document.body;
    const rootId = rootIdOf(root);
    const uid = `${rootId}/${node.getAttribute("data-fs-cid") || ""}`;
    if (seen.has(uid)) {
      continue;
    }
    if (node.hasAttribute("data-fs-owner")) {
      const question = (OWNED_BY_INSTANCE.get(rootId) || []).find(
        (item) =>
          item.cid === node.getAttribute("data-fs-cid") &&
          item.signer === signerKey
      );
      if (!question) {
        continue;
      }
      seen.add(uid);
      stops.push({
        uid,
        element: node,
        kind: "fill",
        placeId: "",
        required: question.required,
        question
      });
      continue;
    }
    seen.add(uid);
    if (node.getAttribute("data-fs-place") === "initials") {
      stops.push({
        uid,
        element: node,
        kind: "initials",
        placeId: `initials.${Number(node.getAttribute("data-fs-no")) || 1}`,
        required: node.getAttribute("data-fs-required") === "1"
      });
    } else {
      signatures += 1;
      stops.push({
        uid,
        element: node,
        kind: "signature",
        placeId: signatures > 1 ? `signature.${signatures}` : "signature",
        required: true
      });
    }
  }
  // questions of instances on the page that are not shown (a printed layout
  // that leaves unanswered questions out)
  OWNED_BY_INSTANCE.forEach((questions, instance) => {
    const root = document.querySelector(
      `[data-fs-instance="${instance.replace(/["\\]/g, "")}"]`
    );
    if (!isShown(root)) {
      return;
    }
    for (const question of questions) {
      const uid = `${instance}/${question.cid}`;
      if (question.signer !== signerKey || seen.has(uid)) {
        continue;
      }
      seen.add(uid);
      stops.push({
        uid,
        element: null,
        kind: "fill",
        placeId: "",
        required: question.required,
        question
      });
    }
  });
  return stops;
}

function sameStops(a: TurnStop[], b: TurnStop[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (stop, index) =>
        stop.uid === b[index].uid &&
        stop.element === b[index].element &&
        stop.question === b[index].question
    )
  );
}

/** The input of a question in the turn bar. */
function FillControl(props: {
  question: OwnedQuestion;
  value: OwnedAnswer;
  disabled: boolean;
  onChange: (value: OwnedAnswer) => void;
}): ReactElement {
  const { question, value, disabled, onChange } = props;
  const label = question.label || "Your answer";
  if (question.type === "checkbox") {
    return (
      <label className="fs-turn__fill fs-turn__fill--check">
        <input
          type="checkbox"
          checked={value === true}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{label}</span>
      </label>
    );
  }
  if (question.multiSelect) {
    const chosen = Array.isArray(value) ? value : [];
    return (
      <div
        className="fs-turn__fill fs-turn__fill--choices"
        role="group"
        aria-label={label}
      >
        {question.options.map((option) => (
          <label key={option.value} className="fs-turn__choice">
            <input
              type="checkbox"
              checked={chosen.includes(option.value)}
              disabled={disabled}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? question.options
                        .map((item) => item.value)
                        .filter(
                          (item) =>
                            item === option.value || chosen.includes(item)
                        )
                    : chosen.filter((item) => item !== option.value)
                )
              }
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    );
  }
  if (question.type === "radio" || question.type === "yesno") {
    return (
      <div
        className="fs-turn__fill fs-turn__fill--choices"
        role="radiogroup"
        aria-label={label}
      >
        {question.options.map((option) => (
          <label key={option.value} className="fs-turn__choice">
            <input
              type="radio"
              name={`fs-turn-${question.cid}`}
              checked={value === option.value}
              disabled={disabled}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    );
  }
  if (question.type === "select") {
    return (
      <select
        className="fs-turn__fill fs-turn__input"
        aria-label={label}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" />
        {question.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  if (question.type === "number") {
    return (
      <input
        className="fs-turn__fill fs-turn__input"
        type="number"
        aria-label={label}
        value={typeof value === "number" ? String(value) : String(value || "")}
        disabled={disabled}
        onChange={(event) => {
          const text = event.target.value;
          const parsed = Number(text);
          onChange(text.trim() !== "" && Number.isFinite(parsed) ? parsed : "");
        }}
      />
    );
  }
  if (question.type === "date" && question.dateCapture === "datetime") {
    const text = typeof value === "string" ? value : "";
    return (
      <input
        className="fs-turn__fill fs-turn__input"
        type="datetime-local"
        aria-label={label}
        value={text.replace(" ", "T").slice(0, 16)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value.replace("T", " "))}
      />
    );
  }
  if (
    question.type === "date" &&
    (question.dateCapture === "time" || question.fullDate)
  ) {
    return (
      <input
        className="fs-turn__fill fs-turn__input"
        type={question.dateCapture === "time" ? "time" : "date"}
        aria-label={label}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  if (question.multiline) {
    return (
      <textarea
        className="fs-turn__fill fs-turn__input"
        aria-label={label}
        rows={2}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <input
      className="fs-turn__fill fs-turn__input"
      type="text"
      aria-label={label}
      value={typeof value === "string" ? value : String(value ?? "")}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/* 0.18.0: one drawing for a list of agreements. A client who has drawn their
   signature in a guided turn signs the next documents of the same sitting by
   tapping: the turn starts with that drawing instead of asking again. Kept in
   this page only (never stored), for the same client (their chart, from the
   token context) and for a short while; a signing page forgets it when a new
   hand-over starts or ends (window.olariForgetSignature). Not for the
   staff-started walk with a signature pad. */
const INK_MEMORY_MS = 20 * 60 * 1000;
interface InkMemory {
  who: string;
  signature: string;
  initials: string;
  at: number;
}
/* 0.22.0: the drawing lives on window, where the fixed layout (PDF) form widget
   reads and writes it too, so a hand-over with both kinds of document asks for
   one drawing. */
const INK_STORE = "__olariTurnInk";
function readInkStore(): InkMemory | null {
  if (typeof window === "undefined") {
    return null;
  }
  return (
    (window as unknown as Record<string, InkMemory | null | undefined>)[
      INK_STORE
    ] || null
  );
}
function writeInkStore(value: InkMemory | null): void {
  if (typeof window !== "undefined") {
    (window as unknown as Record<string, unknown>)[INK_STORE] = value;
  }
}
function inkOwnerOf(tokens: Record<string, string>, line: LineState): string {
  if (line.kind !== "client") {
    return "";
  }
  const id = String(
    tokens["client.record_id"] ||
      tokens["client.chart_id"] ||
      tokens["client.full_name"] ||
      ""
  ).trim();
  return id ? `client|${id}` : "";
}
function recallInk(who: string): InkMemory | null {
  const kept = readInkStore();
  if (!who || !kept || kept.who !== who || !kept.signature) {
    return null;
  }
  if (Date.now() - kept.at > INK_MEMORY_MS) {
    writeInkStore(null);
    return null;
  }
  return kept;
}
function rememberInk(who: string, signature: string, initials: string): void {
  if (!who || !signature) {
    return;
  }
  const before = recallInk(who);
  writeInkStore({
    who,
    signature,
    initials: initials || (before ? before.initials : ""),
    at: Date.now()
  });
}
if (typeof window !== "undefined") {
  (window as unknown as { olariForgetSignature?: () => void }).olariForgetSignature =
    () => {
      writeInkStore(null);
    };
}

/* 0.21.0: a page button with class fs-turn-autostart (client signing:
   Continue) tells the turn the signer is done reading. A signer without a
   place on the document is then asked for the signature at once. */
const AUTO_START_MS = 30 * 1000;
let lastAutoStartAt = 0;
if (typeof document !== "undefined") {
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest && target.closest(".fs-turn-autostart")) {
        lastAutoStartAt = Date.now();
        if (event.isTrusted) {
          // Continue pressed by hand: no box was tapped for this one (the
          // widget's own press, after a tap on a box, is not trusted)
          clearTurnTap();
        }
      }
    },
    true
  );
}

interface TurnAction {
  canExecute: boolean;
  isExecuting: boolean;
  execute: (variables: Record<string, string>) => void;
}

export interface TurnHostProps {
  turnFor?: string;
  turnStart?: string;
  onTurnFinish?: unknown;
  tokens: Record<string, string>;
}

/** Rendered by every viewer instance; only the first one with an open line of
 *  the wanted kind shows anything. */
export function TurnHost(props: TurnHostProps): ReactElement | null {
  const idRef = useRef(0);
  if (!idRef.current) {
    hostSeq += 1;
    idRef.current = hostSeq;
  }
  const state = signingStateOf(props.tokens);
  const turnFor =
    props.turnFor && props.turnFor !== "none" ? props.turnFor : "";
  const candidate = useMemo<LineState | null>(
    () =>
      turnFor && !state.paper
        ? state.lines.find(
            (line) =>
              line.kind === turnFor && line.status === "open" && line.turn
          ) || null
        : null,
    [state, turnFor]
  );
  const candidateKey = candidate ? candidate.key : "";
  useEffect(() => {
    setHost(idRef.current, candidateKey !== "");
    return () => setHost(idRef.current, false);
  }, [candidateKey]);
  const ownerId = useSyncExternalStore(subscribeHosts, firstHost, firstHost);
  const isOwner = candidateKey !== "" && ownerId === idRef.current;
  if (!isOwner || !candidate || typeof document === "undefined") {
    return null;
  }
  return (
    <TurnRunner
      key={candidate.key}
      line={candidate}
      trigger={props.turnStart === "trigger"}
      action={props.onTurnFinish as TurnAction | undefined}
      inkOwner={
        props.turnStart === "trigger" ? "" : inkOwnerOf(props.tokens, candidate)
      }
    />
  );
}

function TurnRunner(props: {
  line: LineState;
  trigger: boolean;
  action: TurnAction | undefined;
  /** who an earlier drawing belongs to ("" = never reuse one) */
  inkOwner: string;
}): ReactElement | null {
  const { line, trigger, inkOwner } = props;
  /* 0.21.0: the signer's own turn (client signing, portal) starts in the
     document. No "Ready to sign?" bar and no "Start signing": the places are
     live at once, a tap on one asks for the drawing when there is none yet and
     fills that place. The staff-started walk (trigger) is as before. */
  const direct = !trigger;
  const [stops, setStops] = useState<TurnStop[]>(() => scanStops(line.key));
  const stopsRef = useRef(stops);
  stopsRef.current = stops;
  const [phase, setPhase] = useState<
    "idle" | "draw" | "walk" | "sending" | "leaving"
  >(direct ? "walk" : "idle");
  /* 0.24.0: the drawing of this sitting has been looked up (a box tapped in
     the answer step is signed only after that, or it would ask to draw again) */
  const [inkReady, setInkReady] = useState(!direct);
  /* 0.24.0: the page has a "reopen the answers" button (class fs-turn-unlock) */
  const [unlockOffered, setUnlockOffered] = useState<boolean>(
    () => unlockButton() !== null
  );
  const leaveTimer = useRef(0);
  const tapTaken = useRef(false);
  /* the signer asked to draw again instead of using the drawing of this sitting */
  const [redraw, setRedraw] = useState(false);
  /* the place whose tap asked for the drawing (null = none, -1 = redraw only) */
  const [pendingTap, setPendingTap] = useState<number | null>(null);
  /* "Draw a new signature" opens empty pads; Cancel puts the drawing back */
  const padBackup = useRef<{
    signature: string;
    initials: string;
    typedName: string;
  } | null>(null);
  /* the page has had time to render its places (a signer without any is then
     asked for one signature for the whole document) */
  const [settled, setSettled] = useState(false);
  const [inlineHosts, setInlineHosts] = useState<Record<string, HTMLElement>>(
    {}
  );
  const [signature, setSignature] = useState("");
  const [initials, setInitials] = useState("");
  const [signatureInk, setSignatureInk] = useState("");
  const [initialsInk, setInitialsInk] = useState("");
  const [useTyped, setUseTyped] = useState(false);
  const [typedName, setTypedName] = useState("");
  const [done, setDone] = useState<Record<string, string>>({});
  const doneRef = useRef(done);
  doneRef.current = done;
  const signatureInkRef = useRef(signatureInk);
  signatureInkRef.current = signatureInk;
  const initialsInkRef = useRef(initialsInk);
  initialsInkRef.current = initialsInk;
  /* answers to the signer's own questions, by stop uid (untouched = stored) */
  const [fills, setFills] = useState<Record<string, OwnedAnswer>>({});
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [viewport, setViewport] = useState<number>(() =>
    typeof window === "undefined" ? 720 : window.innerWidth
  );
  /* the Topaz pad in the staff-started walk, as on PDF forms (0.16.1) */
  const setPadInk = useCallback(
    (target: "signature" | "initials", ink: string): void => {
      if (target === "signature") {
        setSignature(ink);
      } else {
        setInitials(ink);
      }
    },
    []
  );
  const pad = useTurnPad(trigger, setPadInk);
  const padReset = pad.reset;
  const padOn = pad.target !== "" || pad.note !== null;
  useEffect(() => {
    if (phase !== "draw" && padOn) {
      padReset();
    }
  }, [phase, padOn, padReset]);

  /* the drawing of an earlier document of this sitting is ready at once */
  useEffect(() => {
    if (!direct) {
      return undefined;
    }
    const before = recallInk(inkOwner);
    if (!before) {
      setInkReady(true);
      return undefined;
    }
    let alive = true;
    setSignature(before.signature);
    if (before.initials) {
      setInitials(before.initials);
    }
    Promise.all([
      cropInkDataUrl(before.signature),
      before.initials ? cropInkDataUrl(before.initials) : Promise.resolve("")
    ]).then(([nextSignatureInk, nextInitialsInk]) => {
      if (alive) {
        setSignatureInk(nextSignatureInk);
        setInitialsInk(nextInitialsInk);
        setInkReady(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [direct, inkOwner]);
  /* keep the list of places in step with the page */
  useEffect(() => {
    let frame = 0;
    const rescan = (): void => {
      frame = 0;
      const next = scanStops(line.key);
      if (!sameStops(stopsRef.current, next)) {
        setStops(next);
      }
      setUnlockOffered(unlockButton() !== null);
    };
    let quiet = 0;
    const schedule = (): void => {
      if (!frame) {
        frame = window.requestAnimationFrame(rescan);
      }
      // the page is still building: wait for it before deciding it has no place
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => setSettled(true), 700);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    const onResize = (): void => {
      setViewport(window.innerWidth);
      schedule();
    };
    window.addEventListener("resize", onResize);
    const stopOwned = subscribeOwned(schedule);
    schedule();
    return () => {
      observer.disconnect();
      stopOwned();
      window.removeEventListener("resize", onResize);
      window.clearTimeout(quiet);
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [line.key]);

  const needsInitials = stops.some((stop) => stop.kind === "initials");
  /* 0.23.0: a signer whose only boxes are initials (no signature box on the
     page) is asked for the initials alone and sends no signature drawing */
  const noSignature =
    needsInitials && !stops.some((stop) => stop.kind === "signature");
  const hasFills = stops.some((stop) => stop.kind === "fill");
  const hasStops = stops.length > 0;
  /* a signer without a place or a question on the page: one signature for the
     whole document, asked for in a small window over it (0.21.0) */
  const whole = direct && settled && !hasStops;
  const active = (hasStops || whole) && phase !== "idle";

  /* trigger mode: a page button with class pdf-turn-start starts the turn, but
     only when the signer has initials or questions of their own on the form (a
     lone signature keeps the page's own signature step) */
  const needsWalk = needsInitials || hasFills;
  useEffect(() => {
    if (!trigger || !needsWalk || phase !== "idle") {
      return;
    }
    const onClick = (event: MouseEvent): void => {
      const target = event.target as HTMLElement | null;
      if (!target || !target.closest || !target.closest(TURN_START_SELECTOR)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setPhase("draw");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [trigger, needsWalk, phase]);

  /* tell the page (it may hide its own signature bar) */
  const offered = (hasStops || whole) && (!trigger || phase !== "idle");
  useEffect(() => {
    document.body.classList.toggle(BODY_CLASS_ON, offered);
    document.body.classList.toggle(
      BODY_CLASS_WALK,
      offered && (phase === "walk" || phase === "sending" || phase === "leaving")
    );
    return () => {
      document.body.classList.remove(BODY_CLASS_ON);
      document.body.classList.remove(BODY_CLASS_WALK);
    };
  }, [offered, phase]);

  const fillOf = useCallback(
    (stop: TurnStop): OwnedAnswer =>
      Object.prototype.hasOwnProperty.call(fills, stop.uid)
        ? fills[stop.uid]
        : stop.question
        ? ownedAnswerOf(stop.question, stop.question.value)
        : "",
    [fills]
  );
  const isDone = useCallback(
    (stop: TurnStop): boolean =>
      stop.kind === "fill"
        ? isOwnedAnswerGiven(fillOf(stop))
        : Boolean(done[stop.uid]),
    [done, fillOf]
  );
  const missing = stops.filter((stop) => stop.required && !isDone(stop));
  const isDoneRef = useRef(isDone);
  isDoneRef.current = isDone;

  /* 0.21.0: the signer's own questions are answered in the document itself.
     Each printed question row of the signer gets an input in place of its
     answer; the bar only says which one is next. A question that is not a
     printed row (or not on screen) is still asked for in the bar. */
  useEffect(() => {
    if (!direct) {
      return undefined;
    }
    const walking =
      phase === "walk" ||
      phase === "sending" ||
      phase === "leaving" ||
      phase === "draw";
    const next: Record<string, HTMLElement> = {};
    for (const stop of stops) {
      const row = stop.element;
      if (
        stop.kind !== "fill" ||
        !row ||
        !walking ||
        !row.querySelector(":scope > .fsdoc-value")
      ) {
        continue;
      }
      let host = row.querySelector<HTMLElement>(":scope > .fs-turn__inline");
      if (!host) {
        host = document.createElement("span");
        host.className = "fs-turn fs-turn__inline";
        row.appendChild(host);
      }
      if (!row.hasAttribute("data-fs-turn-inline")) {
        row.setAttribute("data-fs-turn-inline", "");
      }
      next[stop.uid] = host;
    }
    setInlineHosts((current) => {
      const keys = Object.keys(next);
      return keys.length === Object.keys(current).length &&
        keys.every((key) => current[key] === next[key])
        ? current
        : next;
    });
    return undefined;
  }, [direct, stops, phase]);

  /* 0.21.0: the date signed shows as soon as the signer's signature is in its
     box (the server writes the real one when the turn is sent) */
  useEffect(() => {
    if (!direct) {
      return undefined;
    }
    const signed = stops.some(
      (stop) =>
        (stop.kind === "signature" ||
          (stop.kind === "initials" &&
            !stops.some((other) => other.kind === "signature"))) &&
        Boolean(done[stop.uid])
    );
    const now = new Date();
    const text = `${now.getMonth() + 1}/${now.getDate()}/${now.getFullYear()}`;
    document
      .querySelectorAll<HTMLElement>(".fs-place--date[data-fs-signer]")
      .forEach((place) => {
        if (place.getAttribute("data-fs-signer") !== line.key) {
          return;
        }
        const lineNode = place.querySelector<HTMLElement>(".fs-place__line");
        if (!lineNode) {
          return;
        }
        const mine = lineNode.hasAttribute("data-fs-turn-date");
        if (signed && !mine && !place.classList.contains("is-done")) {
          lineNode.setAttribute("data-fs-turn-date", "");
          lineNode.textContent = text;
        } else if (!signed && mine) {
          lineNode.removeAttribute("data-fs-turn-date");
          lineNode.innerHTML = "&nbsp;";
        }
      });
    return undefined;
  }, [direct, stops, done, line.key]);

  /* show the turn on the questions: the current one is outlined */
  useEffect(() => {
    const walking =
      phase === "walk" || phase === "sending" || phase === "leaving";
    stops.forEach((stop, stopIndex) => {
      if (stop.kind !== "fill" || !stop.element) {
        return;
      }
      const current = walking && stopIndex === index;
      if (current !== stop.element.hasAttribute("data-fs-turn-current")) {
        if (current) {
          stop.element.setAttribute("data-fs-turn-current", "");
        } else {
          stop.element.removeAttribute("data-fs-turn-current");
        }
      }
    });
    return undefined;
  }, [stops, phase, index]);

  /* show the turn on the places themselves */
  useEffect(() => {
    const walking =
      phase === "walk" || phase === "sending" || phase === "leaving";
    stops.forEach((stop, stopIndex) => {
      if (stop.kind === "fill" || !stop.element) {
        return;
      }
      const slot = stop.element.querySelector<HTMLElement>(".fs-place__turn");
      if (!slot) {
        return;
      }
      const stopDone = walking && Boolean(done[stop.uid]);
      const stateName = !walking
        ? ""
        : stopDone
        ? "done"
        : stopIndex === index
        ? "current"
        : "todo";
      if (slot.getAttribute("data-turn") !== stateName) {
        if (stateName) {
          slot.setAttribute("data-turn", stateName);
        } else {
          slot.removeAttribute("data-turn");
        }
      }
      const ink = stop.kind === "initials" ? initialsInk : signatureInk;
      const html = !walking
        ? ""
        : stopDone
        ? `<img src="${esc(ink)}" alt="" />`
        : `<span>${
            stop.kind === "initials" ? "Tap to initial" : "Tap to sign"
          }</span>`;
      if (slot.getAttribute("data-turn-html") !== html) {
        slot.setAttribute("data-turn-html", html);
        slot.innerHTML = html;
      }
    });
    return undefined;
  }, [stops, phase, done, index, signatureInk, initialsInk]);
  /* leave the page as it was when the turn ends */
  useEffect(
    () => () => {
      document
        .querySelectorAll<HTMLElement>(".fs-place__turn[data-turn-html]")
        .forEach((slot) => {
          slot.removeAttribute("data-turn");
          slot.removeAttribute("data-turn-html");
          slot.innerHTML = "";
        });
      document
        .querySelectorAll<HTMLElement>("[data-fs-turn-current]")
        .forEach((element) => element.removeAttribute("data-fs-turn-current"));
      document
        .querySelectorAll<HTMLElement>("[data-fs-turn-date]")
        .forEach((lineNode) => {
          lineNode.removeAttribute("data-fs-turn-date");
          lineNode.innerHTML = "&nbsp;";
        });
      document
        .querySelectorAll<HTMLElement>("[data-fs-turn-inline]")
        .forEach((row) => {
          row.removeAttribute("data-fs-turn-inline");
          row
            .querySelectorAll(":scope > .fs-turn__inline")
            .forEach((host) => host.remove());
        });
    },
    []
  );

  const reveal = useCallback((stopIndex: number): void => {
    window.setTimeout(() => {
      const stop = stopsRef.current[stopIndex];
      if (stop && stop.element && stop.element.isConnected) {
        stop.element.scrollIntoView({ behavior: "smooth", block: "center" });
        // a question answered in the document: the caret goes into its input
        const input =
          stop.kind === "fill"
            ? stop.element.querySelector<HTMLElement>(
                ".fs-turn__inline input, .fs-turn__inline textarea, .fs-turn__inline select"
              )
            : null;
        if (input && document.activeElement !== input) {
          input.focus({ preventScroll: true });
        }
      }
    }, 60);
  }, []);
  const goTo = useCallback(
    (stopIndex: number): void => {
      const next = Math.max(
        0,
        Math.min(stopsRef.current.length - 1, stopIndex)
      );
      setIndex(next);
      reveal(next);
    },
    [reveal]
  );
  const tap = useCallback((stopIndex: number): void => {
    const stop = stopsRef.current[stopIndex];
    if (!stop || stop.kind === "fill") {
      return;
    }
    setMessage(null);
    setIndex(stopIndex);
    setDone((current) => {
      const next = { ...current };
      if (next[stop.uid]) {
        delete next[stop.uid];
      } else {
        next[stop.uid] = new Date().toISOString();
      }
      return next;
    });
  }, []);

  /** the first place or question after `from` that still waits (-1 = none);
   *  `justDone` = a place signed a moment ago (its state is not in yet) */
  const nextOpen = useCallback((from: number, justDone?: string): number => {
    const list = stopsRef.current;
    for (let at = from + 1; at < list.length; at += 1) {
      if (list[at].uid !== justDone && !isDoneRef.current(list[at])) {
        return at;
      }
    }
    return -1;
  }, []);
  /* 0.21.0, the signer's own turn: a tap on a place signs it and moves on, or
     takes it back; with no drawing yet it asks for one first and then fills
     the place that was tapped */
  const signAt = useCallback(
    (stopIndex: number): void => {
      const stop = stopsRef.current[stopIndex];
      if (!stop || stop.kind === "fill") {
        return;
      }
      const wasSigned = Boolean(doneRef.current[stop.uid]);
      // 0.24.4: signing fixes the answers, so a required one comes first
      const unanswered = wasSigned
        ? -1
        : stopsRef.current.findIndex(
            (other) =>
              other.kind === "fill" &&
              other.required &&
              !isDoneRef.current(other)
          );
      if (unanswered >= 0) {
        goTo(unanswered);
        setMessage("Please answer this question before you sign.");
        return;
      }
      const ink =
        stop.kind === "initials"
          ? initialsInkRef.current
          : signatureInkRef.current;
      if (!ink) {
        setMessage(null);
        setIndex(stopIndex);
        setPendingTap(stopIndex);
        setPhase("draw");
        return;
      }
      const wasDone = Boolean(doneRef.current[stop.uid]);
      tap(stopIndex);
      if (!wasDone) {
        const next = nextOpen(stopIndex, stop.uid);
        if (next >= 0) {
          window.setTimeout(() => goTo(next), 450);
        }
      }
    },
    [tap, goTo, nextOpen]
  );

  /* while walking, a tap on one of the signer's places signs it or takes it back */
  useEffect(() => {
    if (phase !== "walk") {
      return;
    }
    const onClick = (event: MouseEvent): void => {
      const target = event.target as HTMLElement | null;
      if (!target || !target.closest || target.closest(".fs-turn")) {
        return;
      }
      const place = target.closest(".fs-place--ink") as HTMLElement | null;
      const question = place
        ? null
        : (target.closest(
            "[data-fs-okey][data-fs-owner]"
          ) as HTMLElement | null);
      const element = place || question;
      if (!element) {
        return;
      }
      const stopIndex = stopsRef.current.findIndex(
        (stop) => stop.element === element
      );
      if (stopIndex < 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (question) {
        // a question of the signer: the bar asks for it
        goTo(stopIndex);
        return;
      }
      if (direct) {
        signAt(stopIndex);
      } else {
        tap(stopIndex);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [phase, tap, goTo, direct, signAt]);

  /* 0.24.0: the box that was tapped in the answer step (it pressed Continue)
     is the first one signed. Taken once, and only when it is fresh; a turn
     that starts for any other reason drops it. */
  useEffect(() => {
    if (!direct || tapTaken.current || !inkReady) {
      return;
    }
    const noted = readTurnTap();
    if (!noted) {
      if (stops.length > 0 || settled) {
        tapTaken.current = true;
      }
      return;
    }
    const fresh =
      Date.now() - noted.at < TURN_TAP_MS && noted.signer === line.key;
    const at = fresh
      ? stops.findIndex(
          (stop) =>
            stop.kind !== "fill" &&
            Boolean(stop.element) &&
            (stop.element as HTMLElement).getAttribute("data-fs-cid") ===
              noted.cid
        )
      : -1;
    if (at < 0) {
      // not on the page (yet): wait for the page to finish building, then
      // give up
      if (!fresh || settled) {
        tapTaken.current = true;
        clearTurnTap();
      }
      return;
    }
    if (phase !== "walk") {
      return;
    }
    tapTaken.current = true;
    clearTurnTap();
    reveal(at);
    signAt(at);
  }, [direct, inkReady, stops, settled, phase, line.key, reveal, signAt]);

  /* 0.24.0, "Edit answers": everything of this turn is dropped (the boxes
     tapped, the signer's own answers, a drawing made in this turn; a drawing
     kept from an earlier document of the sitting stays) and the page's
     fs-turn-unlock button is pressed. The server puts the document back to
     its answer step, which ends this turn. */
  useEffect(
    () => () => {
      window.clearTimeout(leaveTimer.current);
    },
    []
  );
  const unlock = (): void => {
    const button = unlockButton();
    if (!button || phase !== "walk") {
      setUnlockOffered(button !== null);
      return;
    }
    clearTurnTap();
    tapTaken.current = true;
    setMessage(null);
    setPendingTap(null);
    setRedraw(false);
    setDone({});
    setFills({});
    setIndex(0);
    setUseTyped(false);
    setTypedName("");
    padBackup.current = null;
    const kept = recallInk(inkOwner);
    setSignature(kept ? kept.signature : "");
    setInitials(kept ? kept.initials || "" : "");
    setSignatureInk("");
    setInitialsInk("");
    if (kept) {
      Promise.all([
        cropInkDataUrl(kept.signature),
        kept.initials ? cropInkDataUrl(kept.initials) : Promise.resolve("")
      ]).then(([nextSignatureInk, nextInitialsInk]) => {
        setSignatureInk(nextSignatureInk);
        setInitialsInk(nextInitialsInk);
      });
    }
    setPhase("leaving");
    button.click();
    // the server reopens the answers and this turn ends; if it does not, the
    // turn opens again
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => {
      setPhase((current) => {
        if (current === "leaving") {
          setMessage(
            "Your answers could not be opened. Please try again, or ask a staff member for help."
          );
          return "walk";
        }
        return current;
      });
    }, 15000);
  };
  const unlockControl =
    direct && unlockOffered ? (
      <button
        type="button"
        className="fs-turn__btn fs-turn__btn--quiet fs-turn__btn--unlock"
        data-fs-turn-unlock=""
        disabled={phase !== "walk"}
        onClick={unlock}
      >
        Edit answers
      </button>
    ) : null;

  const finish = (): void => {
    if (missing.length > 0) {
      const questionsOnly = missing.every((item) => item.kind === "fill");
      setMessage(
        direct
          ? questionsOnly
            ? missing.length === 1
              ? "One question still needs your answer."
              : `${missing.length} questions still need your answer.`
            : missing.length === 1
            ? "One place still needs you."
            : `${missing.length} places still need you.`
          : missing.length === 1
          ? "One place still needs you before you can finish."
          : `${missing.length} places still need you before you can finish.`
      );
      goTo(stops.indexOf(missing[0]));
      return;
    }
    const places: Record<string, string> = {};
    const answers: Record<string, OwnedAnswer> = {};
    for (const stop of stops) {
      if (stop.kind === "fill") {
        if (stop.question) {
          answers[stop.question.key] = fillOf(stop);
        }
      } else if (done[stop.uid]) {
        places[stop.placeId] = done[stop.uid];
      }
    }
    const action = props.action;
    if (!action || !action.canExecute) {
      setMessage(
        "This page cannot finish the signature. Please ask a staff member for help."
      );
      return;
    }
    setMessage(null);
    setPhase("sending");
    rememberInk(inkOwner, signature, needsInitials ? initials : "");
    action.execute({
      signature: noSignature ? "" : signatureInk || signature,
      initials: needsInitials ? initialsInk || initials : "",
      places: JSON.stringify(places),
      answers: JSON.stringify(answers)
    });
    // the server signs and sends new signer states; if it refuses, the turn opens again
    window.setTimeout(
      () => setPhase((current) => (current === "sending" ? "walk" : current)),
      15000
    );
  };
  const startWalk = (
    withSignature: string = signature,
    withInitials: string = initials
  ): void => {
    Promise.all([
      cropInkDataUrl(withSignature),
      needsInitials ? cropInkDataUrl(withInitials) : Promise.resolve("")
    ]).then(([nextSignatureInk, nextInitialsInk]) => {
      padBackup.current = null;
      setSignatureInk(nextSignatureInk);
      setInitialsInk(nextInitialsInk);
      setPhase("walk");
      if (!direct) {
        setIndex(0);
        reveal(0);
        return;
      }
      // the place whose tap asked for the drawing is signed with it
      const at = pendingTap;
      setPendingTap(null);
      const tapped = at !== null && at >= 0 ? stopsRef.current[at] : undefined;
      if (at !== null && tapped && tapped.kind !== "fill") {
        const inkNow =
          tapped.kind === "initials" ? nextInitialsInk : nextSignatureInk;
        if (inkNow) {
          setDone((current) =>
            current[tapped.uid]
              ? current
              : { ...current, [tapped.uid]: new Date().toISOString() }
          );
          const next = nextOpen(at, tapped.uid);
          if (next >= 0) {
            window.setTimeout(() => goTo(next), 450);
          }
        }
      }
    });
  };
  /* a signer without a place on the page: the one signature for the document */
  const signWhole = (): void => {
    const action = props.action;
    if (!action || !action.canExecute) {
      setMessage(
        "This page cannot finish the signature. Please ask a staff member for help."
      );
      return;
    }
    cropInkDataUrl(signature).then((ink) => {
      setMessage(null);
      setPhase("sending");
      rememberInk(inkOwner, signature, "");
      action.execute({
        signature: ink || signature,
        initials: "",
        places: "{}",
        answers: "{}"
      });
      window.setTimeout(
        () => setPhase((current) => (current === "sending" ? "walk" : current)),
        15000
      );
    });
  };
  /* ... asked for at once when the signer has just said they are done reading
     (a page button with class fs-turn-autostart, e.g. Continue) */
  const wholeAsked = useRef(false);
  useEffect(() => {
    if (!whole || wholeAsked.current || phase !== "walk") {
      return;
    }
    wholeAsked.current = true;
    if (Date.now() - lastAutoStartAt < AUTO_START_MS) {
      setPhase("draw");
    }
  }, [whole, phase]);

  if (!hasStops && !whole) {
    return null;
  }
  const signCount = stops.filter((stop) => stop.kind === "signature").length;
  const initialCount = stops.filter((stop) => stop.kind === "initials").length;
  const fillCount = stops.filter((stop) => stop.kind === "fill").length;
  const counts = [
    fillCount ? `${fillCount} to fill in` : "",
    initialCount ? `${initialCount} to initial` : "",
    noSignature ? "" : `${Math.max(1, signCount)} to sign`
  ]
    .filter(Boolean)
    .join(" · ");

  if (phase === "idle") {
    // only the staff-started walk waits (for its page button)
    return null;
  }

  if (phase === "draw") {
    // the one signature for the document: the drawing of this sitting is shown
    // again, ready to use
    const keepInk = whole && !redraw && Boolean(signatureInk) && Boolean(signature);
    // 0.22.0: the signature of this sitting is kept and only the initials are
    // missing (an earlier document had none): the window asks for the initials alone
    const initialsOnly =
      direct &&
      !whole &&
      needsInitials &&
      !useTyped &&
      Boolean(signatureInk) &&
      Boolean(signature) &&
      !initialsInk &&
      padBackup.current === null;
    // ... or the signer has no signature box at all (0.23.0)
    const initialsAlone = initialsOnly || noSignature;
    const room = Math.min(viewport - 48, 640);
    const narrow = room < 520;
    const initialsWidth = needsInitials
      ? initialsAlone
        ? Math.min(room, 320)
        : narrow
        ? room
        : 180
      : 0;
    const padWidth = Math.max(
      200,
      needsInitials && !narrow ? room - initialsWidth - 16 : room
    );
    const padHeight = 150;
    return createPortal(
      <div className="fs-turn fs-turn__backdrop">
        <div
          className="fs-turn__draw"
          role="dialog"
          aria-modal="true"
          aria-label={initialsAlone ? "Draw your initials" : "Draw your signature"}
        >
          <div className="fs-turn__title">
            {whole
              ? `Sign here${line.name ? `, ${line.name}` : ""}`
              : initialsAlone
              ? `Draw your initials${line.name ? `, ${line.name}` : ""}`
              : direct
              ? `Draw your signature${line.name ? `, ${line.name}` : ""}`
              : `Draw your signature once${line.name ? `, ${line.name}` : ""}`}
          </div>
          {whole ? (
            <div className="fs-turn__text">
              {line.statement ||
                "Your signature goes at the end of this document."}
            </div>
          ) : noSignature ? (
            <div className="fs-turn__text">
              {direct
                ? pendingTap !== null && pendingTap >= 0
                  ? "You draw your initials once. The box you tapped is filled with them. After that, a tap fills a box."
                  : "You draw your initials once. A tap fills a box with them."
                : `You will tap each place on the document to add your initials${
                    hasFills ? ", and answer the questions that are yours" : ""
                  }. Nothing is initialed until you tap it.`}
            </div>
          ) : initialsOnly ? (
            <div className="fs-turn__text">
              Your signature is kept. You draw your initials once. The box you
              tapped is filled with them. After that, a tap fills a box.
            </div>
          ) : direct ? (
            <div className="fs-turn__text">
              {needsInitials
                ? "You draw your signature and your initials once."
                : "You draw your signature once."}{" "}
              {pendingTap !== null && pendingTap >= 0
                ? "The box you tapped is filled with it. After that, a tap fills a box."
                : "A tap fills a box with it."}
            </div>
          ) : (
            <div className="fs-turn__text">
              You will tap each place on the document to add{" "}
              {needsInitials
                ? "your initials or your signature"
                : "your signature"}
              {hasFills ? ", and answer the questions that are yours" : ""}.
              Nothing is signed until you tap it.
            </div>
          )}
          {keepInk ? (
            <div className="fs-turn__kept">
              <div className="fs-turn__pad-head">
                <span className="fs-turn__lab">Your signature</span>
                <span className="fs-turn__pad-actions">
                  <button
                    type="button"
                    className="fs-turn__link"
                    onClick={() => {
                      setRedraw(true);
                      setSignature("");
                      setTypedName("");
                    }}
                  >
                    Draw a new signature
                  </button>
                </span>
              </div>
              <div className="fs-turn__kept-ink">
                <img src={signatureInk} alt="Your signature" />
              </div>
            </div>
          ) : (
          <div className="fs-turn__pads">
            {initialsAlone ? null : (
            <div className="fs-turn__pad" style={{ width: padWidth }}>
              <div className="fs-turn__pad-head">
                <span className="fs-turn__lab">Your signature</span>
                <span className="fs-turn__pad-actions">
                  <button
                    type="button"
                    className="fs-turn__link"
                    onClick={() => {
                      setUseTyped((current) => !current);
                      setSignature("");
                      setTypedName("");
                      if (needsInitials) {
                        setInitials("");
                      }
                    }}
                  >
                    {useTyped ? "Draw instead" : "Type my name instead"}
                  </button>
                  {pad.offered && !useTyped ? (
                    <button
                      type="button"
                      className="fs-turn__link"
                      onClick={() => pad.press("signature")}
                    >
                      {pad.target === "signature"
                        ? "Take from pad"
                        : "Use signature pad"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="fs-turn__link"
                    onClick={() => {
                      setSignature("");
                      setTypedName("");
                    }}
                  >
                    Clear
                  </button>
                </span>
              </div>
              {useTyped ? (
                <input
                  className="fs-turn__typed"
                  type="text"
                  placeholder="Type your full name"
                  aria-label="Type your full name"
                  value={typedName}
                  onChange={(event) => {
                    const name = event.target.value;
                    setTypedName(name);
                    setSignature(
                      typedInkDataUrl(name, padWidth - 4, padHeight - 4)
                    );
                    if (needsInitials) {
                      setInitials(
                        typedInkDataUrl(
                          initialsOfName(name),
                          initialsWidth - 4,
                          padHeight - 4
                        )
                      );
                    }
                  }}
                />
              ) : null}
              <InkPad
                width={padWidth - 4}
                height={padHeight - 4}
                value={signature}
                onChange={setSignature}
                readOnly={useTyped}
                placeholder={useTyped ? "" : "Sign here with your finger"}
              />
            </div>
            )}
            {needsInitials ? (
              <div className="fs-turn__pad" style={{ width: initialsWidth }}>
                <div className="fs-turn__pad-head">
                  <span className="fs-turn__lab">Your initials</span>
                  <span className="fs-turn__pad-actions">
                    {pad.offered && !useTyped ? (
                      <button
                        type="button"
                        className="fs-turn__link"
                        onClick={() => pad.press("initials")}
                      >
                        {pad.target === "initials" ? "Take from pad" : "Use pad"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="fs-turn__link"
                      onClick={() => setInitials("")}
                    >
                      Clear
                    </button>
                  </span>
                </div>
                <InkPad
                  width={initialsWidth - 4}
                  height={padHeight - 4}
                  value={initials}
                  onChange={setInitials}
                  placeholder="Your initials"
                />
              </div>
            ) : null}
          </div>
          )}
          {message ? <div className="fs-turn__alert">{message}</div> : null}
          {pad.note ? <div className="fs-turn__padnote">{pad.note}</div> : null}
          <div className="fs-turn__foot">
            <span className="fs-turn__text">{whole ? "" : counts}</span>
            <button
              type="button"
              className="fs-turn__btn"
              onClick={() => {
                setMessage(null);
                setPendingTap(null);
                if (padBackup.current) {
                  setSignature(padBackup.current.signature);
                  setInitials(padBackup.current.initials);
                  setTypedName(padBackup.current.typedName);
                  padBackup.current = null;
                }
                setPhase(direct ? "walk" : "idle");
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="fs-turn__btn fs-turn__btn--primary"
              disabled={
                noSignature
                  ? !initials
                  : !signature || (needsInitials && !initials)
              }
              onClick={() => (whole ? signWhole() : startWalk())}
            >
              {whole
                ? "Sign"
                : initialsAlone && direct
                ? "Use these initials"
                : direct
                ? "Use this signature"
                : "Start"}
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  const sending = phase === "sending";
  const leaving = phase === "leaving";
  const busy = sending || leaving;
  /* 0.24.4, the signer's own turn: from the first box signed the signer's
     answers are fixed. Taking the signature back (a tap on a signed box) opens
     them again. */
  const fillsLocked = direct && Object.keys(done).length > 0;
  if (whole) {
    // the one signature for the document: the bar opens the small window
    return createPortal(
      <div className="fs-turn fs-turn__bar" role="group" aria-label="Signing">
        <div className="fs-turn__bar-info">
          <b>{line.title}</b>
          <span
            className={`fs-turn__hint${message ? " is-warning" : ""}`}
            role="status"
          >
            {leaving
              ? "Opening your answers…"
              : sending
              ? "Saving your signature…"
              : message || "Read the document, then tap Sign."}
          </span>
        </div>
        <div className="fs-turn__bar-btns">
          {unlockControl}
          <button
            type="button"
            className="fs-turn__btn fs-turn__btn--primary"
            disabled={busy}
            onClick={() => {
              setMessage(null);
              setRedraw(false);
              setPhase("draw");
            }}
          >
            Sign
          </button>
        </div>
      </div>,
      document.body
    );
  }

  const stop = stops[Math.min(index, stops.length - 1)];
  const isLast = index >= stops.length - 1;
  // a place still empty: the bar's main button fills it (a question is
  // answered in the document, or in the bar itself)
  const needsAct = Boolean(stop && stop.kind !== "fill" && !isDone(stop));
  const inline = Boolean(stop && stop.kind === "fill" && inlineHosts[stop.uid]);
  /* the signer's own turn: Next goes to what still waits, and sends the turn
     when nothing does */
  const upNext = direct ? nextOpen(index) : -1;
  const hint = ((): string => {
    if (!stop) {
      return "";
    }
    if (fillsLocked && stop.kind === "fill") {
      // 0.24.4: also when everything is done, or Back onto an answer would
      // only say "All set" beside a field that cannot be typed in
      const locked = stop.question ? stop.question.label.trim() : "";
      return `${
        locked || "Your answer"
      }: signed, so it can no longer be changed. To change it, tap your ${
        noSignature ? "initials" : "signature"
      } to take ${noSignature ? "them" : "it"} back.`;
    }
    if (direct && missing.length === 0 && upNext < 0 && isDone(stop)) {
      return "All set. Tap Next.";
    }
    if (!direct && isLast && missing.length === 0 && isDone(stop)) {
      return "Check the page, then tap Finish.";
    }
    if (stop.kind === "fill") {
      const caption = stop.question ? stop.question.label.trim() : "";
      const optional = stop.required ? "" : " (you may leave it empty)";
      return inline
        ? `${caption || "Your answer"}: type it in the document${optional}.`
        : `${caption || "Fill this in"}${optional}`;
    }
    if (stop.kind === "signature") {
      if (direct) {
        return isDone(stop)
          ? missing.length > 0
            ? "Signed. Tap Next for what is left."
            : "Signed. Tap the box to take it back."
          : Object.keys(done).length === 0
          ? "Read the document, then tap Sign."
          : "Tap Sign, or the box, to sign here.";
      }
      return isDone(stop)
        ? "Signed. Tap the box to take it back."
        : "Tap Sign to put your signature here.";
    }
    return isDone(stop)
      ? "Initialed. Tap the box to take it back."
      : direct
      ? stop.required
        ? "Tap the box to add your initials."
        : "Tap the box to add your initials, or skip this one."
      : stop.required
      ? "Add your initials here."
      : "Add your initials here, or skip this one.";
  })();
  const act = (): void => {
    const at = index;
    if (direct) {
      // the box may be further down: show it while it is signed
      reveal(at);
      signAt(at);
      return;
    }
    tap(at);
    if (at < stops.length - 1) {
      window.setTimeout(() => goTo(at + 1), 450);
    }
  };
  const forward = (): void => {
    if (!direct) {
      if (isLast) {
        finish();
      } else {
        goTo(index + 1);
      }
      return;
    }
    if (upNext >= 0) {
      goTo(upNext);
    } else {
      finish();
    }
  };
  // one place only: the count says nothing the page does not
  const showCount = !direct || stops.length > 1;
  const fillPortals = direct
    ? stops
        .filter((item) => item.kind === "fill" && inlineHosts[item.uid])
        .map((item) =>
          item.question
            ? createPortal(
                <span
                  className="fs-turn__inline-field"
                  onFocusCapture={() => {
                    const at = stopsRef.current.findIndex(
                      (other) => other.uid === item.uid
                    );
                    if (at >= 0) {
                      setIndex(at);
                    }
                  }}
                >
                  <FillControl
                    question={item.question}
                    value={fillOf(item)}
                    disabled={busy || fillsLocked}
                    onChange={(next) => {
                      setMessage(null);
                      setFills((current) => ({ ...current, [item.uid]: next }));
                    }}
                  />
                </span>,
                inlineHosts[item.uid],
                item.uid
              )
            : null
        )
    : null;
  return active ? (
    <Fragment>
      {fillPortals}
      {createPortal(
        <div
          className={`fs-turn fs-turn__bar${direct ? " fs-turn__bar--direct" : ""}`}
          role="group"
          aria-label="Signing steps"
        >
          <div className="fs-turn__bar-info">
            {showCount ? (
              <b>
                {Math.min(index + 1, stops.length)} of {stops.length}
              </b>
            ) : null}
            {showCount ? (
              <span className="fs-turn__meter">
                <i
                  style={{
                    width: `${Math.round(((index + 1) / stops.length) * 100)}%`
                  }}
                />
              </span>
            ) : null}
            <span
              className={`fs-turn__hint${message ? " is-warning" : ""}`}
              role="status"
            >
              {leaving
                ? "Opening your answers…"
                : sending
                ? noSignature
                  ? "Saving your initials…"
                  : "Saving your signature…"
                : message || hint}
            </span>
          </div>
          {stop && stop.kind === "fill" && stop.question && !inline ? (
            <div className="fs-turn__bar-fill">
              <FillControl
                key={stop.uid}
                question={stop.question}
                value={fillOf(stop)}
                disabled={busy || fillsLocked}
                onChange={(next) => {
                  setMessage(null);
                  setFills((current) => ({ ...current, [stop.uid]: next }));
                }}
              />
            </div>
          ) : null}
          <div className="fs-turn__bar-btns">
            {unlockControl}
            {direct ? (
              index === 0 ? (
                (noSignature ? initialsInk : signatureInk) ? (
                  <button
                    type="button"
                    className="fs-turn__btn fs-turn__btn--quiet"
                    disabled={busy}
                    onClick={() => {
                      setMessage(null);
                      // a new drawing starts on empty pads (0.22.0: the old
                      // drawing stayed on the pad and new strokes went on top)
                      padBackup.current = { signature, initials, typedName };
                      setSignature("");
                      setInitials("");
                      setTypedName("");
                      setPendingTap(-1);
                      setPhase("draw");
                    }}
                  >
                    {noSignature ? "Draw new initials" : "Draw a new signature"}
                  </button>
                ) : null
              ) : (
                <button
                  type="button"
                  className="fs-turn__btn"
                  disabled={busy}
                  onClick={() => goTo(index - 1)}
                >
                  Back
                </button>
              )
            ) : (
              <button
                type="button"
                className="fs-turn__btn"
                disabled={busy}
                onClick={() =>
                  index === 0 ? setPhase("draw") : goTo(index - 1)
                }
              >
                Back
              </button>
            )}
            {needsAct && stop && !stop.required ? (
              <button
                type="button"
                className="fs-turn__btn"
                disabled={busy}
                onClick={forward}
              >
                {!direct && isLast ? "Finish" : "Skip"}
              </button>
            ) : null}
            <button
              type="button"
              className="fs-turn__btn fs-turn__btn--primary"
              disabled={busy}
              onClick={() => (needsAct ? act() : forward())}
            >
              {needsAct
                ? stop && stop.kind === "initials"
                  ? "Add initials"
                  : "Sign"
                : !direct && isLast
                ? "Finish"
                : "Next"}
            </button>
          </div>
        </div>,
        document.body
      )}
    </Fragment>
  ) : null;
}

/* ------------------------------------------------------------- the designer */

/** The form's signers out of the Signers datasource; null when it is not bound
 *  or not loaded yet. Rows without a valid signer key are left out. */
export function signersFromRows(
  rows: Array<{ key: unknown; title: unknown }> | null
): SignerRef[] | null {
  if (!rows) {
    return null;
  }
  const signers: SignerRef[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const key = normalizeSignerKey(row.key);
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    const kind = signerKindOfKey(key) as SignerKind;
    const title =
      typeof row.title === "string" && row.title.trim()
        ? row.title.trim()
        : KIND_LABEL[kind];
    signers.push({ key, kind, title });
  }
  rememberSignerTitles(signers);
  return signers;
}

/** The toolbox items of the Signing group (Title is only offered as a kind
 *  of place in the properties, as in the PDF form designer). */
export const PALETTE_PARTS: SignPart[] = [
  "signature",
  "initials",
  "date",
  "name"
];

/* "Filled in by" (0.16.0): a question a signer fills in during their turn
   carries `owner` = that signer's key (the PDF form widget's field property of
   the same name). Only simple questions can belong to a signer: the turn asks
   for them one by one in its bar. */
export const OWNER_TYPES: ReadonlySet<string> = new Set([
  "text",
  "number",
  "date",
  "select",
  "radio",
  "yesno",
  "checkbox"
]);

/** May this component be filled in by a signer during their turn? */
export function canHaveOwner(component: {
  type: string;
  repeatGroup?: { key?: string } | null;
}): boolean {
  return OWNER_TYPES.has(component.type) && !component.repeatGroup?.key;
}

/** What one signer has on the form, in words (the PDF form widget's wording):
 *  "1 signature · 2 initials · 1 date signed · 2 fields"; "" when nothing. */
export function describeSignerPlaces(
  signerKey: string,
  components: Array<{
    type: string;
    signer?: string;
    signPart?: string;
    owner?: string;
  }>
): string {
  const counts: Record<SignPart | "fields", number> = {
    signature: 0,
    initials: 0,
    date: 0,
    name: 0,
    title: 0,
    fields: 0
  };
  for (const component of components) {
    if (component.type === "signature" && component.signer === signerKey) {
      counts[normalizeSignPart(component.signPart) || "signature"] += 1;
    } else if (component.owner === signerKey) {
      counts.fields += 1;
    }
  }
  const parts: string[] = [];
  const add = (count: number, one: string, many: string): void => {
    if (count > 0) {
      parts.push(`${count} ${count === 1 ? one : many}`);
    }
  };
  add(counts.signature, "signature", "signatures");
  add(counts.initials, "initials", "initials");
  add(counts.date, "date signed", "dates signed");
  add(counts.name, "printed name", "printed names");
  add(counts.title, "title", "titles");
  add(counts.fields, "field", "fields");
  return parts.join(" · ");
}

/** The line under "Placing for" (PDF form widget wording). */
export function placingCountText(
  placingFor: string,
  components: Array<{
    type: string;
    signer?: string;
    signPart?: string;
    owner?: string;
  }>
): string {
  if (placingFor) {
    return (
      describeSignerPlaces(placingFor, components) ||
      "Nothing on the template yet. Place a signature or initials box before you publish."
    );
  }
  const free = components.filter(
    (component) => component.type === "signature" && !component.signer
  ).length;
  return free > 0
    ? `${free} signature ${free === 1 ? "box" : "boxes"}, signed while drafting`
    : "Signed while drafting. No rights, no order.";
}

/** The properties of a new place. */
export function newPlaceProps(
  part: SignPart,
  signer: string,
  components: PlaceComponentLike[]
): Pick<
  PlaceComponentLike,
  "signer" | "signPart" | "placeNo" | "required" | "label"
> {
  const tracked = signer && normalizeSignerKey(signer) ? signer : "";
  const effective: SignPart = tracked ? part : "signature";
  return {
    signer: tracked || undefined,
    signPart: tracked ? effective : undefined,
    placeNo:
      tracked && effective === "initials"
        ? nextPlaceNo(tracked, components)
        : undefined,
    required: tracked !== "" && effective === "initials",
    label: defaultPlaceLabel(effective, tracked)
  };
}

const PART_HELP: Record<SignPart, string> = {
  signature:
    "The signature shows here once the signer signs. Every signer of a template needs at least one signature or initials box before the template can be published.",
  initials:
    "The signer taps here to initial during their turn. A signer may have initials boxes only, without a signature box.",
  date: "Fills itself with the date the signer signs.",
  name: "Fills itself with the signer's name when they sign.",
  title: "Fills itself with the signer's title on the form when they sign."
};

/** What the place properties change on a component. */
export type PlacePatch = Partial<
  Pick<
    PlaceComponentLike,
    "signer" | "signPart" | "placeNo" | "required" | "label"
  >
>;

/** The properties of a signature place in the designer (replaces the field
 *  properties for a signature component). */
export function SigningPropertiesPanel(props: {
  component: PlaceComponentLike;
  components: PlaceComponentLike[];
  signers: SignerRef[] | null;
  onChange: (patch: PlacePatch) => void;
}): ReactElement {
  const { component, components, signers } = props;
  const signer = component.signer || "";
  const part: SignPart = signer
    ? component.signPart || "signature"
    : "signature";
  const others = components.filter((item) => item.id !== component.id);
  const isDefaultLabel = (
    label: string,
    forPart: SignPart,
    forSigner: string
  ): boolean =>
    !label.trim() ||
    label === component.key ||
    label === defaultPlaceLabel(forPart, forSigner);
  const known = (signers || []).some((item) => item.key === signer);
  const change = (nextSigner: string, nextPart: SignPart): void => {
    const tracked = nextSigner ? nextSigner : "";
    const effective: SignPart = tracked ? nextPart : "signature";
    const keepNo =
      effective === "initials" &&
      tracked === signer &&
      part === "initials" &&
      Number(component.placeNo) > 0;
    props.onChange({
      signer: tracked || undefined,
      signPart: tracked ? effective : undefined,
      placeNo:
        effective === "initials"
          ? keepNo
            ? component.placeNo
            : nextPlaceNo(tracked, others)
          : undefined,
      required:
        effective === "initials"
          ? part === "initials"
            ? component.required
            : true
          : false,
      label: isDefaultLabel(component.label, part, signer)
        ? defaultPlaceLabel(effective, tracked)
        : component.label
    });
  };
  return (
    <div className="rjsf-builder__form fs-sign-props">
      <div className="rjsf-builder__subtitle">Signing place</div>
      <label className="rjsf-builder__field">
        <span>Signer</span>
        <select
          className="rjsf-builder__select"
          value={signer}
          onChange={(event) => change(event.target.value, part)}
        >
          {(signers || []).map((item) => (
            <option key={item.key} value={item.key}>
              {item.title}
            </option>
          ))}
          {signer && !known ? (
            <option value={signer}>{`${signerTitle(
              signer
            )} (not a signer of this template)`}</option>
          ) : null}
          {part === "signature" ? (
            <option value="">Anyone, not tracked</option>
          ) : null}
        </select>
      </label>
      {signer ? (
        <label className="rjsf-builder__field">
          <span>Kind of place</span>
          <select
            className="rjsf-builder__select"
            value={part}
            onChange={(event) => change(signer, event.target.value as SignPart)}
          >
            {SIGN_PARTS.map((item) => (
              <option key={item} value={item}>
                {PART_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="rjsf-builder__field">
        <span>Shown to the signer as</span>
        <input
          className="rjsf-builder__input"
          value={component.label === component.key ? "" : component.label}
          placeholder={defaultPlaceLabel(part, signer)}
          onChange={(event) => props.onChange({ label: event.target.value })}
        />
      </label>
      {signer && part === "initials" ? (
        <label className="rjsf-builder__toggle">
          <input
            type="checkbox"
            checked={Boolean(component.required)}
            onChange={(event) =>
              props.onChange({ required: event.target.checked })
            }
          />
          <span>
            Required: the signer cannot finish without initialing here
          </span>
        </label>
      ) : null}
      <div className="rjsf-builder__help fs-sign-props__help">
        {signer
          ? PART_HELP[part]
          : "Not tracked: anyone with the document open can sign here while drafting, with no rights and no order. Pick a signer to track it."}
      </div>
      {signers && signers.length === 0 ? (
        <div className="rjsf-builder__help">
          This template has no signers yet. Add one in the Signers card above the
          designer.
        </div>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------------- the checks */

export interface SigningIssue {
  /** "" for an issue about the form as a whole */
  componentId: string;
  text: string;
}

/** "Check": what an admin should look at before publishing (wording as in the
 *  PDF form widget's Check form). */
export function checkSigning(
  components: Array<{
    id: string;
    type: string;
    signer?: string;
    signPart?: string;
    owner?: string;
  }>,
  signers: SignerRef[] | null
): SigningIssue[] {
  const issues: SigningIssue[] = [];
  const places = components.filter(
    (component) => component.type === "signature" && component.signer
  );
  if (signers) {
    const known = new Set(signers.map((signer) => signer.key));
    for (const component of components) {
      if (component.owner && !known.has(component.owner)) {
        issues.push({
          componentId: component.id,
          text: "This question is filled in by a signer this template no longer has. Choose who fills it in again under Filled in by."
        });
      }
    }
    for (const signer of signers) {
      const mine = places.filter((place) => place.signer === signer.key);
      // 0.22.0: every signer of a template needs a box to tap (the publish
      // rule of 12/4), also when the template has no place at all yet.
      // 0.23.0: initials boxes alone are enough (decision of 12/7); a date,
      // printed name or title fills itself and is not a box to tap.
      const hasBox = mine.some((place) => {
        const part = normalizeSignPart(place.signPart) || "signature";
        return part === "signature" || part === "initials";
      });
      if (!hasBox) {
        issues.push({
          componentId: "",
          text: mine.length
            ? `${signer.title} has places on the template but no signature or initials box. Every signer needs one before the template can be published.`
            : `${signer.title} has no signature or initials box on the template. Every signer needs one before the template can be published.`
        });
      }
    }
    for (const place of places) {
      if (!known.has(place.signer as string)) {
        issues.push({
          componentId: place.id,
          text: `This ${PART_LABEL[
            normalizeSignPart(place.signPart) || "signature"
          ].toLowerCase()} belongs to a signer this template no longer has. Give it to another signer or remove it.`
        });
      }
    }
  }
  const free = components.filter(
    (component) => component.type === "signature" && !component.signer
  );
  if (
    free.length > 0 &&
    (places.length > 0 || (signers && signers.length > 0))
  ) {
    const one = free.length === 1;
    issues.push({
      componentId: free[0].id,
      text: `${free.length} signature ${
        one ? "box is" : "boxes are"
      } not tracked: anyone with the document open can sign ${
        one ? "it" : "them"
      } while drafting, with no rights and no order. Select ${
        one ? "it" : "them"
      } and move ${one ? "it" : "them"} to a signer if ${
        one ? "it" : "they"
      } should be tracked.`
    });
  }
  return issues;
}
