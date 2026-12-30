// THE RECORD FORM — the data shape of a Contact item and of a Company item, and
// the one read that turns the stored JSON into the fields a person sees.
//
// An agent that finds a company or a contact files ONE item per record, in one
// of the two content forms below, and keeps the source it read (the retrieved
// original JSON, as a cache) and the same fields as columns in this package's
// own tables (`cinatra.declaredTables`). The item is what a person reviews and
// releases; what happens after the release is the agent's work, not this
// package's.
//
// THIS MODULE HOLDS DATA SHAPE AND NOTHING ELSE. It does not look anything up,
// it does not score, merge or correct a record, and it does not decide what may
// go to the CRM. It reads the stored JSON and names, never guesses, every case
// where it cannot: pure, total and never throwing.
//
// IT NORMALIZES, IT DOES NOT REWRITE. The one normalization is trimming the
// surrounding whitespace off a text field, so a blank field and a missing field
// are the same absence. No other value is altered, substituted or defaulted.

/** The content form of a Contact item. */
export const CRM_CONTACT_MIME = "application/vnd.cinatra.crm-contact+json";
/** The content form of a Company item. */
export const CRM_COMPANY_MIME = "application/vnd.cinatra.crm-company+json";

/** The object type an agent files a Contact item as. */
export const CRM_CONTACT_OBJECT_TYPE = "@cinatra-ai/crm-artifacts:contact";
/** The object type an agent files a Company item as. */
export const CRM_COMPANY_OBJECT_TYPE = "@cinatra-ai/crm-artifacts:company";

/** The key that marks a document as a record of this form, and its version. */
export const CRM_RECORD_FORM_MARKER = "cinatraCrmRecord";
export const CRM_RECORD_FORM_VERSION = 1;

export type CrmRecordKind = "contact" | "company";

/** Where the record came from: the provider the agent read it from, the
 * provider's own id for it, and when it was read. */
export interface CrmRecordSource {
  provider: string | null;
  id: string | null;
  retrievedAt: string | null;
}

export interface CrmCompany {
  kind: "company";
  /** The ID of the record that is already in the CRM, as the CRM connector gave
   * it; null or absent when the CRM does not have the record yet. */
  crmId?: string | null;
  name: string | null;
  domain: string | null;
  website: string | null;
  industry: string | null;
  employeeCount: number | null;
  location: string | null;
  linkedinUrl: string | null;
  description: string | null;
  source: CrmRecordSource;
}

export interface CrmContact {
  kind: "contact";
  /** As on a company. */
  crmId?: string | null;
  /** The ID of the contact's company in the CRM, as the connector gave it. */
  companyCrmId?: string | null;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  companyName: string | null;
  companyDomain: string | null;
  location: string | null;
  source: CrmRecordSource;
}

export type CrmRecord = CrmCompany | CrmContact;

export type CrmRecordParseReason =
  | "unknown-form"
  | "not-json"
  | "not-an-object"
  | "not-this-form"
  | "form-version"
  | "kind-mismatch"
  | "no-identity";

export type CrmRecordParse =
  | { ok: true; record: CrmRecord }
  | { ok: false; reason: CrmRecordParseReason };

/** The record kind a content form names, or null for any other form. */
export function crmRecordKindOfMime(mime: unknown): CrmRecordKind | null {
  if (typeof mime !== "string") return null;
  const base = mime.toLowerCase().split(";")[0]?.trim();
  if (base === CRM_CONTACT_MIME) return "contact";
  if (base === CRM_COMPANY_MIME) return "company";
  return null;
}

/** The record kind an object type names, or null for any other type. */
export function crmRecordKindOfObjectType(objectType: unknown): CrmRecordKind | null {
  if (objectType === CRM_CONTACT_OBJECT_TYPE) return "contact";
  if (objectType === CRM_COMPANY_OBJECT_TYPE) return "company";
  return null;
}

/** A text field as the agent stored it, or null when it stored nothing usable. */
function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** A count as the agent stored it: a whole, non-negative number, or null. */
function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function source(value: unknown): CrmRecordSource {
  const row = value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
  return { provider: text(row.provider), id: text(row.id), retrievedAt: text(row.retrievedAt) };
}

/** The line a person scans for: the company's name, or the contact's name. */
export function crmRecordHeading(record: CrmRecord): string | null {
  if (record.kind === "company") return record.name ?? record.domain;
  const parts = [record.firstName, record.lastName].filter((p): p is string => p !== null);
  return record.fullName ?? (parts.length > 0 ? parts.join(" ") : null) ?? record.email;
}

/**
 * Read one record from the stored text of a pinned revision, in the content
 * form `mime` names. Total: every input returns a record or a named reason.
 */
export function parseCrmRecord(raw: string, mime: unknown): CrmRecordParse {
  const expected = crmRecordKindOfMime(mime);
  if (expected === null) return { ok: false, reason: "unknown-form" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "not-json" };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "not-an-object" };
  }
  const row = parsed as Record<string, unknown>;
  if (!(CRM_RECORD_FORM_MARKER in row)) return { ok: false, reason: "not-this-form" };
  if (row[CRM_RECORD_FORM_MARKER] !== CRM_RECORD_FORM_VERSION) return { ok: false, reason: "form-version" };
  if (row.kind !== expected) return { ok: false, reason: "kind-mismatch" };

  const record: CrmRecord = expected === "company"
    ? {
        kind: "company",
        crmId: text(row.crmId),
        name: text(row.name),
        domain: text(row.domain),
        website: text(row.website),
        industry: text(row.industry),
        employeeCount: count(row.employeeCount),
        location: text(row.location),
        linkedinUrl: text(row.linkedinUrl),
        description: text(row.description),
        source: source(row.source),
      }
    : {
        kind: "contact",
        crmId: text(row.crmId),
        companyCrmId: text(row.companyCrmId),
        fullName: text(row.fullName),
        firstName: text(row.firstName),
        lastName: text(row.lastName),
        jobTitle: text(row.jobTitle),
        email: text(row.email),
        phone: text(row.phone),
        linkedinUrl: text(row.linkedinUrl),
        companyName: text(row.companyName),
        companyDomain: text(row.companyDomain),
        location: text(row.location),
        source: source(row.source),
      };

  // A record nobody could name is not drawn as one: a company needs its name
  // or its domain, a contact a name or an email address.
  if (crmRecordHeading(record) === null) return { ok: false, reason: "no-identity" };
  return { ok: true, record };
}

/** One field as the display draws it: a label, the value, and whether the
 * value is an address the reader may open. */
export interface CrmRecordField {
  key: string;
  label: string;
  value: string;
  href: string | null;
  multiline: boolean;
  /** What the write does to the CRM; only the "Action" field names it, and the
   * view draws its icon. */
  action?: "create" | "update" | null;
}

/** An http or https address without credentials, or null. Anything else — a
 * bare domain included, which would need a scheme guessed — is drawn as plain
 * text and never as a link. */
export function webAddress(value: string | null): string | null {
  if (value === null) return null;
  if (!/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username !== "" || url.password !== "") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function field(
  key: string,
  label: string,
  value: string | number | null,
  options: { link?: boolean; multiline?: boolean } = {},
): CrmRecordField | null {
  if (value === null) return null;
  const shown = typeof value === "number" ? value.toLocaleString("en-US") : value;
  return {
    key,
    label,
    value: shown,
    href: options.link === true && typeof value === "string" ? webAddress(value) : null,
    multiline: options.multiline === true,
    action: null,
  };
}

/** The fields of a record, in the order the display draws them; a field the
 * agent did not store draws no row at all. The first one says what the write
 * does: "Create" for a record the CRM does not have, "Update" for one it has.
 * The CRM's own IDs are never drawn. */
export function crmRecordFields(record: CrmRecord): CrmRecordField[] {
  const action: CrmRecordField = text(record.crmId)
    ? { key: "action", label: "Action", value: "Update", href: null, multiline: false, action: "update" }
    : { key: "action", label: "Action", value: "Create", href: null, multiline: false, action: "create" };
  const rows = record.kind === "company"
    ? [
        action,
        field("domain", "Domain", record.domain),
        field("website", "Website", record.website, { link: true }),
        field("industry", "Industry", record.industry),
        field("employeeCount", "Employees", record.employeeCount),
        field("location", "Location", record.location),
        field("linkedinUrl", "LinkedIn", record.linkedinUrl, { link: true }),
        field("description", "Description", record.description, { multiline: true }),
      ]
    : [
        action,
        field("jobTitle", "Job title", record.jobTitle),
        field("companyName", "Company", record.companyName),
        field("companyDomain", "Company domain", record.companyDomain),
        field("email", "Email", record.email),
        field("phone", "Phone", record.phone),
        field("location", "Location", record.location),
        field("linkedinUrl", "LinkedIn", record.linkedinUrl, { link: true }),
      ];
  return rows.filter((row): row is CrmRecordField => row !== null);
}

/** The muted line under the heading: what the record is, and where it came from. */
export function crmRecordFacts(record: CrmRecord): string {
  const facts: string[] = [record.kind === "company" ? "Company" : "Contact"];
  if (record.source.provider !== null) facts.push(`Found via ${record.source.provider}`);
  if (record.source.retrievedAt !== null) facts.push(record.source.retrievedAt);
  return facts.join(" · ");
}

/** The one-line summary the preview slot draws. */
export function crmRecordSummary(record: CrmRecord): string {
  const heading = crmRecordHeading(record) ?? "";
  const second = record.kind === "company"
    ? record.domain ?? record.industry
    : record.jobTitle ?? record.companyName;
  return [record.kind === "company" ? "Company" : "Contact", heading, second]
    .filter((p): p is string => p !== null && p !== "")
    .join(" · ");
}
