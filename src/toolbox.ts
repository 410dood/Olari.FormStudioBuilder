/* The toolbox (0.16.0): one toolbox for Form Studio and the PDF form designer
 * (mendix.PdfTemplateDesigner 0.10.0). Same groups in the same order, the same
 * name for the same thing, a code chip and a label on every tool:
 *
 *   Find a tool… > Placing for > Fills in > Signs > Form content > Client data
 *   > the tools only this designer has (Layout, Chart tables, Shared fields)
 *
 * Only names, chips and grouping live here. What a tool adds to the form is
 * unchanged (the same field type, block style and stored label as before), so
 * a saved form never changes because of the toolbox. Search also finds a tool
 * by the name it had before 0.16.0.
 */

export interface ToolMeta {
  /** short code on the chip */
  chip: string;
  /** the name in the toolbox (and the Type list) */
  label: string;
  /** tooltip: what the tool adds */
  tooltip: string;
  /** other words search should find it by (old names first) */
  aliases: string[];
}

/** Fills in: questions, in toolbox order. */
export const FILLS_IN_ORDER = [
  "text",
  "number",
  "date",
  "select",
  "radio",
  "yesno",
  "checkbox",
  "matrix",
  "datagrid",
  "total"
] as const;

export const FIELD_TOOL_META: Record<string, ToolMeta> = {
  text: {
    chip: "T",
    label: "Text field",
    tooltip: "A question answered by typing",
    aliases: ["text input", "text box", "textarea", "email"]
  },
  number: {
    chip: "#",
    label: "Number",
    tooltip: "A question answered with a number",
    aliases: ["integer", "slider", "stepper", "scale"]
  },
  date: {
    chip: "CAL",
    label: "Date / time",
    tooltip: "A date, a time, or both",
    aliases: ["date field", "date", "time", "datetime"]
  },
  select: {
    chip: "SEL",
    label: "Dropdown",
    tooltip: "Pick one, or several, from a list",
    aliases: ["select", "multi-select", "choice"]
  },
  radio: {
    chip: "RAD",
    label: "Radio buttons",
    tooltip: "Pick one option, shown as buttons",
    aliases: ["radio", "radio group", "choice"]
  },
  yesno: {
    chip: "Y/N",
    label: "Yes / No",
    tooltip: "A yes or no question",
    aliases: ["yes/no", "yesno", "choice"]
  },
  checkbox: {
    chip: "CHK",
    label: "Checkbox",
    tooltip: "A box to tick",
    aliases: ["check box", "switch", "toggle"]
  },
  matrix: {
    chip: "GRD",
    label: "Rating grid",
    tooltip: "Rate several rows on the same scale",
    aliases: ["matrix", "matrix / rating grid", "likert"]
  },
  datagrid: {
    chip: "DG",
    label: "Data grid",
    tooltip: "A table whose rows are filled in",
    aliases: ["datagrid", "table", "rows"]
  },
  total: {
    chip: "SUM",
    label: "Calculated total",
    tooltip: "Adds up the scores of other questions",
    aliases: ["total", "score", "sum"]
  }
};

/** Signs: chip and tooltip per kind of place (labels: signing.tsx PART_LABEL). */
export const SIGN_TOOL_META: Record<string, { chip: string; tooltip: string }> =
  {
    signature: { chip: "SIG", tooltip: "Where the signer signs" },
    initials: { chip: "INI", tooltip: "Where the signer adds their initials" },
    date: {
      chip: "DT",
      tooltip: "Fills itself with the date the signer signs"
    },
    name: { chip: "NM", tooltip: "Fills itself with the signer's name" },
    title: { chip: "TTL", tooltip: "Fills itself with the signer's title" }
  };

/** Form content: text block styles, in toolbox order. The stored label of a
 *  new block stays the old one (Paragraph, Divider): only the name changes. */
export const FORM_CONTENT_META: Record<string, ToolMeta> = {
  heading1: {
    chip: "H1",
    label: "Heading",
    tooltip: "A heading",
    aliases: ["title", "formatting"]
  },
  heading2: {
    chip: "H2",
    label: "Subheading",
    tooltip: "A smaller heading",
    aliases: ["formatting"]
  },
  paragraph: {
    chip: "FX",
    label: "Fixed text",
    tooltip: "Text that prints as written",
    aliases: ["paragraph", "text block", "formatting"]
  },
  divider: {
    chip: "LN",
    label: "Line",
    tooltip: "A line across the template",
    aliases: ["divider", "rule", "formatting"]
  },
  spacer: {
    chip: "SP",
    label: "Spacer",
    tooltip: "Empty space",
    aliases: ["space", "gap", "formatting"]
  },
  pageBreak: {
    chip: "PB",
    label: "Page break",
    tooltip: "Starts a new page in the PDF",
    aliases: ["page", "break", "formatting"]
  }
};

/** Client data: the tools shown without searching (PDF form designer's list). */
export const CLIENT_DATA_PINNED: Array<{ key: string; label: string }> = [
  { key: "client.full_name", label: "Client full name" },
  { key: "client.dob", label: "Client date of birth" },
  { key: "client.chart_id", label: "Client chart ID" },
  { key: "sys.date", label: "Current date" },
  { key: "doc.provider_name", label: "Provider name" }
];

/** Chip of a client data item by its kind of token. */
export function tokenChip(kind: string | undefined): string {
  return kind === "doc" ? "DOC" : kind === "computed" ? "NOW" : "CL";
}

/** Group names and the words search finds a whole group by. */
export const TOOL_GROUPS = {
  fillsIn: {
    label: "Fills in",
    aliases: ["questions", "basic", "choice", "special"]
  },
  signs: { label: "Signs", aliases: ["signing", "signature", "signer"] },
  formContent: { label: "Template content", aliases: ["formatting", "text"] },
  clientData: {
    label: "Client data",
    aliases: ["client", "token", "auto-filled"]
  },
  layout: { label: "Layout", aliases: ["section"] },
  chartTables: {
    label: "Chart tables",
    aliases: ["system templates", "system template"]
  },
  sharedFields: { label: "Shared fields", aliases: ["shared"] }
} as const;

/** Does the search text match any of these words? An empty search matches. */
export function toolMatches(
  search: string,
  ...words: Array<string | undefined>
): boolean {
  const needle = (search || "").trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return words.some(
    (word) => typeof word === "string" && word.toLowerCase().includes(needle)
  );
}

/** Does a search name this whole group (then every tool of it shows)? An empty
 *  search names no group. */
export function groupMatches(
  search: string,
  group: { label: string; aliases: readonly string[] }
): boolean {
  return (
    Boolean((search || "").trim()) &&
    toolMatches(search, group.label, ...group.aliases)
  );
}
