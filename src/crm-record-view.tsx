// THE RECORD VIEW — the one composition the detail slot draws for a Contact or
// a Company item, in the representation slot of the review target and on the
// artifact's own page alike.
//
// It reuses the read-only display the drawings already fix for a reviewed
// record of fields (specs/app-artifact-review.html section XI.14): the title
// with Download at the end of the same line, a muted line of facts beneath it,
// then each field, its label above its value, a long value in a bounded block
// that scrolls. It adds no control of its own: no decision, no edit, no form
// and no button. The review surface owns the decision around it.
//
// NEVER BLANK: content it cannot read becomes a named sentence in its place.
// NEVER MORE THAN THERE IS: a field the agent did not store draws no row.

import { Plus, RefreshCw } from "lucide-react";
import { type CSSProperties, type ReactNode } from "react";

import {
  crmRecordFacts,
  crmRecordFields,
  crmRecordHeading,
  parseCrmRecord,
  type CrmRecordField,
  type CrmRecordParseReason,
} from "./crm-record-model";

const MONO =
  'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace)';

const listStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 };

const factsStyle: CSSProperties = {
  fontSize: "12px",
  color: "var(--muted-foreground, #6b7280)",
  margin: 0,
};

const fieldStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 };

const fieldLabelStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--foreground, #111827)",
};

const inlineValueStyle: CSSProperties = {
  fontSize: "13px",
  color: "var(--foreground, #111827)",
  wordBreak: "break-word",
};

const actionStyle: CSSProperties = {
  ...inlineValueStyle,
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
};

const linkValueStyle: CSSProperties = {
  ...inlineValueStyle,
  color: "var(--primary, #2563eb)",
  textDecoration: "none",
};

const blockValueStyle: CSSProperties = {
  fontFamily: MONO,
  fontSize: "12px",
  color: "var(--foreground, #111827)",
  background: "var(--surface-muted, #f3f4f6)",
  border: "1px solid var(--border, #e5e7eb)",
  borderRadius: "6px",
  padding: "8px 10px",
  margin: 0,
  maxHeight: "320px",
  overflow: "auto",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
};

const noticeStyle: CSSProperties = {
  fontFamily: MONO,
  fontSize: "12px",
  color: "var(--muted-foreground, #6b7280)",
  padding: "8px 0",
};

const PARSE_MESSAGES: Record<CrmRecordParseReason, string> = {
  "unknown-form": "This artifact is not a contact or a company record, so this view has nothing to draw.",
  "not-json": "This record cannot be drawn: its content is not a JSON document.",
  "not-an-object": "This record cannot be drawn: its content holds something other than one record.",
  "not-this-form": "This record cannot be drawn: its content is not in the record form this view reads.",
  "form-version": "This record cannot be drawn: it was stored in a version of the record form this view does not read.",
  "kind-mismatch": "This record cannot be drawn: its content describes a different kind of record than its form names.",
  "no-identity": "This record cannot be drawn: it carries no name to show it by.",
};

/** The sentence a reader sees when the stored record cannot be read. */
export function crmRecordParseMessage(reason: CrmRecordParseReason): string {
  return PARSE_MESSAGES[reason] ?? PARSE_MESSAGES["not-this-form"];
}

/** The icon of the action: a plus for a new record, two circling arrows for one
 * that is updated. It takes the colour of the text. */
const ACTION_ICONS = { create: Plus, update: RefreshCw };

function ActionValue({ action, value }: { action: "create" | "update"; value: string }): ReactNode {
  const Icon = ACTION_ICONS[action];
  return (
    <span style={actionStyle} data-crm-field-value data-crm-action={action}>
      <Icon aria-hidden size={14} strokeWidth={2} style={{ flexShrink: 0 }} />
      {value}
    </span>
  );
}

/** One field, read only. */
export function CrmRecordFieldRow({ field }: { field: CrmRecordField }): ReactNode {
  return (
    <div style={fieldStyle} data-crm-field={field.key}>
      <span style={fieldLabelStyle}>{field.label}</span>
      {field.action !== null ? (
        <ActionValue action={field.action} value={field.value} />
      ) : field.multiline ? (
        <pre style={blockValueStyle} data-crm-field-value>
          {field.value}
        </pre>
      ) : field.href !== null ? (
        <a style={linkValueStyle} href={field.href} rel="noreferrer noopener" target="_blank" data-crm-field-value>
          {field.value}
        </a>
      ) : (
        <span style={inlineValueStyle} data-crm-field-value>
          {field.value}
        </span>
      )}
    </div>
  );
}

/**
 * The record read from the stored text: the facts line and the fields, or a
 * named sentence when the text is not a record of the form `mime` names.
 * Returns the heading too, so the caller can title the view with it.
 */
export function readCrmRecordView(
  text: string,
  mime: unknown,
): { heading: string | null; body: ReactNode } {
  const parsed = parseCrmRecord(text, mime);
  if (!parsed.ok) {
    return {
      heading: null,
      body: (
        <div style={noticeStyle} data-crm-record-floor={parsed.reason}>
          {crmRecordParseMessage(parsed.reason)}
        </div>
      ),
    };
  }
  const { record } = parsed;
  return {
    heading: crmRecordHeading(record),
    body: (
      <div style={listStyle} data-crm-record={record.kind}>
        <p style={factsStyle} data-crm-record-facts>
          {crmRecordFacts(record)}
        </p>
        {crmRecordFields(record).map((field) => (
          <CrmRecordFieldRow key={field.key} field={field} />
        ))}
      </div>
    ),
  };
}
